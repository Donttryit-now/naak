import { eq } from "drizzle-orm";
import type {
  AdminTaggedPieceDto,
  HallmarkRecordInput,
  InventoryBalanceDto,
  RegisterTaggedPieceRequest,
  SetInventoryBalanceRequest,
  TransferInventoryRequest,
  TransferInventoryResponse
} from "@silver/api-contracts";
import type { AuthenticatedStaffContext, WorkerBindings } from "../../bindings";
import type { CoreDb } from "../../db/core-client";
import {
  pieces,
  productVariants,
  products,
  stores
} from "../../db/schema-core";
import { appendAuditLog } from "../../lib/audit-chain";
import { purgeEdgeAndNotifyStorefront } from "../../lib/edge-cache";
import { AppError } from "../../lib/errors";
import { refreshProductCardSummary } from "../catalogue/card-summary";
import { getComplianceConfig } from "../pricing/repository";

export async function setAdminInventoryBalance(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly input: SetInventoryBalanceRequest;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<InventoryBalanceDto> {
  const nowMs = args.nowMs ?? Date.now();
  if (
    args.staff.role === "STORE_MANAGER" &&
    args.staff.assignedStoreId !== args.input.storeId
  ) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Store Manager can only adjust stock for their assigned store"
    );
  }

  const [variant] = await args.db
    .select({
      id: productVariants.id,
      productId: productVariants.productId,
      slug: products.slug,
      inventoryMode: products.inventoryMode
    })
    .from(productVariants)
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(eq(productVariants.id, args.input.variantId))
    .limit(1);

  if (!variant) {
    throw new AppError(404, "NOT_FOUND", "Product variant was not found");
  }
  if (variant.inventoryMode === "TAGGED_PIECE") {
    throw new AppError(
      422,
      "UNPROCESSABLE_ENTITY",
      "Tagged-piece products are tracked per barcoded piece; manage pieces in BIS Hallmarks & Pieces."
    );
  }

  const [store] = await args.db
    .select({ id: stores.id })
    .from(stores)
    .where(eq(stores.id, args.input.storeId))
    .limit(1);
  if (!store) {
    throw new AppError(404, "NOT_FOUND", "Store was not found");
  }

  const existing = await args.env.DB_CORE.prepare(
    `SELECT id, available_qty, reserved_qty, quarantine_qty
     FROM inventory_balances
     WHERE variant_id = ? AND store_id = ?
     LIMIT 1`
  )
    .bind(args.input.variantId, args.input.storeId)
    .first<{
      id: string;
      available_qty: number;
      reserved_qty: number;
      quarantine_qty: number;
    }>();

  const nextQuarantineQty =
    args.input.quarantineQty !== undefined
      ? args.input.quarantineQty
      : (existing?.quarantine_qty ?? 0);

  const balanceId = existing?.id ?? `inv_${crypto.randomUUID().slice(0, 12)}`;
  if (existing) {
    await args.env.DB_CORE.prepare(
      "UPDATE inventory_balances SET available_qty = ?, quarantine_qty = ?, updated_at_ms = ? WHERE id = ?"
    )
      .bind(args.input.availableQty, nextQuarantineQty, nowMs, balanceId)
      .run();
  } else {
    await args.env.DB_CORE.prepare(
      `INSERT INTO inventory_balances (
        id, variant_id, store_id, available_qty, reserved_qty, quarantine_qty, updated_at_ms
      ) VALUES (?, ?, ?, ?, 0, ?, ?)`
    )
      .bind(
        balanceId,
        args.input.variantId,
        args.input.storeId,
        args.input.availableQty,
        nextQuarantineQty,
        nowMs
      )
      .run();
  }

  await refreshProductCardSummary(args.env.DB_CORE, variant.productId, nowMs);

  const audit = await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "INVENTORY_BALANCE_SET",
    entityType: "inventory_balances",
    entityId: balanceId,
    before: existing
      ? {
          availableQty: existing.available_qty,
          quarantineQty: existing.quarantine_qty
        }
      : null,
    after: {
      variantId: args.input.variantId,
      storeId: args.input.storeId,
      availableQty: args.input.availableQty,
      quarantineQty: nextQuarantineQty
    },
    requestId: args.requestId,
    nowMs
  });

  await purgeEdgeAndNotifyStorefront({
    env: args.env,
    executionCtx: args.executionCtx,
    namespaces: ["catalogue"],
    revalidate: {
      tags: ["catalogue:products", `product:${variant.slug}`],
      paths: ["/", `/products/${variant.slug}`]
    },
    nowMs
  });

  return {
    id: balanceId,
    variantId: args.input.variantId,
    storeId: args.input.storeId,
    availableQty: args.input.availableQty,
    reservedQty: existing?.reserved_qty ?? 0,
    quarantineQty: nextQuarantineQty,
    auditEntryHash: audit.entryHash
  };
}

export async function registerAdminTaggedPiece(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly input: RegisterTaggedPieceRequest;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<AdminTaggedPieceDto> {
  const nowMs = args.nowMs ?? Date.now();
  if (
    args.staff.role === "STORE_MANAGER" &&
    args.staff.assignedStoreId !== args.input.storeId
  ) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Store Manager can only register tagged pieces for their assigned store"
    );
  }

  const [variant] = await args.db
    .select({
      id: productVariants.id,
      productId: productVariants.productId,
      slug: products.slug,
      inventoryMode: products.inventoryMode
    })
    .from(productVariants)
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(eq(productVariants.id, args.input.variantId))
    .limit(1);

  if (!variant) {
    throw new AppError(404, "NOT_FOUND", "Product variant was not found");
  }
  if (variant.inventoryMode !== "TAGGED_PIECE") {
    throw new AppError(
      422,
      "UNPROCESSABLE_ENTITY",
      "Tagged barcoded pieces can only be registered on TAGGED_PIECE products"
    );
  }

  const [store] = await args.db
    .select({ id: stores.id })
    .from(stores)
    .where(eq(stores.id, args.input.storeId))
    .limit(1);
  if (!store) {
    throw new AppError(404, "NOT_FOUND", "Store was not found");
  }

  // Enforce dynamic BIS Silver Hallmarking Policy from compliance_config
  const compliance = await getComplianceConfig(args.db);
  if (compliance && !args.input.hallmark) {
    const policy = compliance.silverHallmarkPolicy;
    const mandatoryAll925 =
      policy === "MANDATORY_ALL_925" && args.input.purity === "925";
    const mandatoryByWeight =
      policy === "MANDATORY_ABOVE_WEIGHT_MG" &&
      args.input.weight.netMg >= compliance.hallmarkMandatoryWeightMg;
    if (mandatoryAll925 || mandatoryByWeight) {
      throw new AppError(
        422,
        "UNPROCESSABLE_ENTITY",
        "BIS Hallmark HUID record is mandatory for this silver piece under active compliance policy",
        [{ path: "hallmark", message: "Hallmark HUID is required" }]
      );
    }
  }

  const pieceId = `piece_${crypto.randomUUID().slice(0, 12)}`;
  const existingBalance = await args.env.DB_CORE.prepare(
    "SELECT id FROM inventory_balances WHERE variant_id = ? AND store_id = ? LIMIT 1"
  )
    .bind(args.input.variantId, args.input.storeId)
    .first<{ id: string }>();

  const stmts: D1PreparedStatement[] = [
    args.env.DB_CORE.prepare(
      `INSERT INTO pieces (
        id, barcode_tag, product_id, variant_id, store_id, purity,
        gross_weight_mg, less_weight_mg, net_weight_mg,
        supplier_cost_paise, warehouse_bin_code, status,
        reservation_id, reserved_until_ms, sold_order_id, created_at_ms, updated_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'available', NULL, NULL, NULL, ?, ?)`
    ).bind(
      pieceId,
      args.input.barcodeTag,
      variant.productId,
      args.input.variantId,
      args.input.storeId,
      args.input.purity,
      args.input.weight.grossMg,
      args.input.weight.lessMg,
      args.input.weight.netMg,
      args.input.supplierCostPaise,
      args.input.warehouseBinCode,
      nowMs,
      nowMs
    )
  ];

  if (args.input.hallmark) {
    const hm = args.input.hallmark;
    stmts.push(
      args.env.DB_CORE.prepare(
        `INSERT INTO hallmark_records (
          id, piece_id, huid_code, bis_assay_centre_name, bis_licence_no,
          certified_purity, certificate_r2_key, hallmarked_at_ms, created_at_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        `hm_${crypto.randomUUID().slice(0, 12)}`,
        pieceId,
        hm.huidCode,
        hm.bisAssayCentreName,
        hm.bisLicenceNo,
        hm.certifiedPurity,
        hm.certificateR2Key,
        Date.parse(hm.hallmarkedAt),
        nowMs
      )
    );
  }

  if (existingBalance) {
    stmts.push(
      args.env.DB_CORE.prepare(
        "UPDATE inventory_balances SET available_qty = available_qty + 1, updated_at_ms = ? WHERE id = ?"
      ).bind(nowMs, existingBalance.id)
    );
  } else {
    stmts.push(
      args.env.DB_CORE.prepare(
        `INSERT INTO inventory_balances (
          id, variant_id, store_id, available_qty, reserved_qty, quarantine_qty, updated_at_ms
        ) VALUES (?, ?, ?, 1, 0, 0, ?)`
      ).bind(
        `inv_${crypto.randomUUID().slice(0, 12)}`,
        args.input.variantId,
        args.input.storeId,
        nowMs
      )
    );
  }

  try {
    await args.env.DB_CORE.batch(stmts);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("UNIQUE constraint failed")) {
      throw new AppError(
        409,
        "CONFLICT",
        "Barcode tag or BIS Hallmark HUID already exists"
      );
    }
    throw err;
  }

  await refreshProductCardSummary(args.env.DB_CORE, variant.productId, nowMs);

  const audit = await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "PIECE_REGISTERED",
    entityType: "pieces",
    entityId: pieceId,
    after: {
      barcodeTag: args.input.barcodeTag,
      variantId: args.input.variantId,
      storeId: args.input.storeId,
      netMg: args.input.weight.netMg,
      huidCode: args.input.hallmark?.huidCode ?? null
    },
    requestId: args.requestId,
    nowMs
  });

  await purgeEdgeAndNotifyStorefront({
    env: args.env,
    executionCtx: args.executionCtx,
    namespaces: ["catalogue"],
    revalidate: {
      tags: ["catalogue:products", `product:${variant.slug}`],
      paths: ["/", `/products/${variant.slug}`]
    },
    nowMs
  });

  return {
    pieceId,
    barcodeTag: args.input.barcodeTag,
    productId: variant.productId,
    variantId: args.input.variantId,
    storeId: args.input.storeId,
    purity: args.input.purity,
    weight: args.input.weight,
    status: "available",
    huidCode: args.input.hallmark?.huidCode ?? null,
    auditEntryHash: audit.entryHash
  };
}

export async function attachPieceHallmarkRecord(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly pieceId: string;
  readonly input: HallmarkRecordInput;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<AdminTaggedPieceDto> {
  const nowMs = args.nowMs ?? Date.now();
  const [piece] = await args.db
    .select()
    .from(pieces)
    .where(eq(pieces.id, args.pieceId))
    .limit(1);

  if (!piece) {
    throw new AppError(404, "NOT_FOUND", "Tagged silver piece was not found");
  }

  try {
    await args.env.DB_CORE.prepare(
      `INSERT INTO hallmark_records (
        id, piece_id, huid_code, bis_assay_centre_name, bis_licence_no,
        certified_purity, certificate_r2_key, hallmarked_at_ms, created_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        `hm_${crypto.randomUUID().slice(0, 12)}`,
        piece.id,
        args.input.huidCode,
        args.input.bisAssayCentreName,
        args.input.bisLicenceNo,
        args.input.certifiedPurity,
        args.input.certificateR2Key,
        Date.parse(args.input.hallmarkedAt),
        nowMs
      )
      .run();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("UNIQUE constraint failed")) {
      throw new AppError(
        409,
        "CONFLICT",
        "Piece already has a hallmark record or HUID code is duplicate"
      );
    }
    throw err;
  }

  const audit = await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "PIECE_HALLMARK_ATTACHED",
    entityType: "pieces",
    entityId: piece.id,
    after: {
      huidCode: args.input.huidCode,
      certifiedPurity: args.input.certifiedPurity
    },
    requestId: args.requestId,
    nowMs
  });

  await purgeEdgeAndNotifyStorefront({
    env: args.env,
    executionCtx: args.executionCtx,
    namespaces: ["catalogue"],
    revalidate: { tags: ["catalogue:products"] },
    nowMs
  });

  return {
    pieceId: piece.id,
    barcodeTag: piece.barcodeTag,
    productId: piece.productId,
    variantId: piece.variantId,
    storeId: piece.storeId,
    purity: piece.purity,
    weight: {
      grossMg: piece.grossWeightMg,
      lessMg: piece.lessWeightMg,
      netMg: piece.netWeightMg
    },
    status: piece.status,
    huidCode: args.input.huidCode,
    auditEntryHash: audit.entryHash
  };
}

export async function transferAdminInventory(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly input: TransferInventoryRequest;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<TransferInventoryResponse> {
  const nowMs = args.nowMs ?? Date.now();
  if (args.input.fromStoreId === args.input.toStoreId) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Source and destination stores must be different."
    );
  }

  const [variant] = await args.db
    .select({
      id: productVariants.id,
      productId: productVariants.productId,
      slug: products.slug,
      inventoryMode: products.inventoryMode
    })
    .from(productVariants)
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(eq(productVariants.id, args.input.variantId))
    .limit(1);

  if (!variant) {
    throw new AppError(404, "NOT_FOUND", "Product variant was not found");
  }
  if (variant.inventoryMode === "TAGGED_PIECE") {
    throw new AppError(
      422,
      "UNPROCESSABLE_ENTITY",
      "Bulk transfers apply to SKU_QUANTITY items only. Tagged pieces are transferred individually."
    );
  }

  const [fromStore] = await args.db
    .select({ id: stores.id })
    .from(stores)
    .where(eq(stores.id, args.input.fromStoreId))
    .limit(1);
  const [toStore] = await args.db
    .select({ id: stores.id })
    .from(stores)
    .where(eq(stores.id, args.input.toStoreId))
    .limit(1);
  if (!fromStore || !toStore) {
    throw new AppError(404, "NOT_FOUND", "Source or destination store was not found");
  }

  const source = await args.env.DB_CORE.prepare(
    `SELECT id, available_qty FROM inventory_balances
     WHERE variant_id = ? AND store_id = ? LIMIT 1`
  )
    .bind(args.input.variantId, args.input.fromStoreId)
    .first<{ id: string; available_qty: number }>();

  if (!source || source.available_qty < args.input.quantity) {
    throw new AppError(
      409,
      "CONFLICT",
      `Insufficient stock in source store (available: ${source?.available_qty ?? 0}, requested: ${args.input.quantity}).`
    );
  }

  const dest = await args.env.DB_CORE.prepare(
    `SELECT id, available_qty FROM inventory_balances
     WHERE variant_id = ? AND store_id = ? LIMIT 1`
  )
    .bind(args.input.variantId, args.input.toStoreId)
    .first<{ id: string; available_qty: number }>();

  const stmts: D1PreparedStatement[] = [
    args.env.DB_CORE.prepare(
      `UPDATE inventory_balances
       SET available_qty = available_qty - ?, updated_at_ms = ?
       WHERE id = ? AND available_qty >= ?`
    ).bind(args.input.quantity, nowMs, source.id, args.input.quantity)
  ];

  if (dest) {
    stmts.push(
      args.env.DB_CORE.prepare(
        `UPDATE inventory_balances
         SET available_qty = available_qty + ?, updated_at_ms = ?
         WHERE id = ?`
      ).bind(args.input.quantity, nowMs, dest.id)
    );
  } else {
    stmts.push(
      args.env.DB_CORE.prepare(
        `INSERT INTO inventory_balances (
          id, variant_id, store_id, available_qty, reserved_qty, quarantine_qty, updated_at_ms
        ) VALUES (?, ?, ?, ?, 0, 0, ?)`
      ).bind(
        `inv_${crypto.randomUUID().slice(0, 12)}`,
        args.input.variantId,
        args.input.toStoreId,
        args.input.quantity,
        nowMs
      )
    );
  }

  const results = await args.env.DB_CORE.batch(stmts);
  if (Number(results[0]?.meta?.changes ?? 0) !== 1) {
    throw new AppError(
      409,
      "CONFLICT",
      "Stock changed concurrently; please refresh and try again."
    );
  }

  const fromAvailableQty = source.available_qty - args.input.quantity;
  const toAvailableQty = (dest?.available_qty ?? 0) + args.input.quantity;

  await refreshProductCardSummary(args.env.DB_CORE, variant.productId, nowMs);

  const audit = await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "INVENTORY_TRANSFERRED",
    entityType: "inventory_balances",
    entityId: `${args.input.variantId}:${args.input.fromStoreId}->${args.input.toStoreId}`,
    before: {
      fromAvailableQty: source.available_qty,
      toAvailableQty: dest?.available_qty ?? 0
    },
    after: {
      quantity: args.input.quantity,
      fromAvailableQty,
      toAvailableQty
    },
    requestId: args.requestId,
    nowMs
  });

  await purgeEdgeAndNotifyStorefront({
    env: args.env,
    executionCtx: args.executionCtx,
    namespaces: ["catalogue"],
    revalidate: {
      tags: ["catalogue:products", `product:${variant.slug}`],
      paths: ["/", `/products/${variant.slug}`]
    },
    nowMs
  });

  return {
    variantId: args.input.variantId,
    fromStoreId: args.input.fromStoreId,
    toStoreId: args.input.toStoreId,
    quantity: args.input.quantity,
    fromAvailableQty,
    toAvailableQty,
    auditEntryHash: audit.entryHash
  };
}

export async function updateAdminTaggedPiece(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly pieceId: string;
  readonly input: {
    readonly storeId?: string;
    readonly warehouseBinCode?: string | null;
    readonly status?: "available" | "written_off";
  };
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<{
  pieceId: string;
  storeId: string;
  warehouseBinCode: string | null;
  status: string;
  auditEntryHash: string;
}> {
  const nowMs = args.nowMs ?? Date.now();
  const row = await args.env.DB_CORE.prepare(
    `SELECT pc.id, pc.barcode_tag, pc.product_id, pc.variant_id, pc.store_id,
            pc.warehouse_bin_code, pc.status, p.slug AS product_slug
     FROM pieces pc
     JOIN products p ON p.id = pc.product_id
     WHERE pc.id = ?
     LIMIT 1`
  )
    .bind(args.pieceId)
    .first<{
      id: string;
      barcode_tag: string;
      product_id: string;
      variant_id: string;
      store_id: string;
      warehouse_bin_code: string | null;
      status: string;
      product_slug: string;
    }>();

  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Tagged silver piece was not found");
  }

  if (
    args.staff.role === "STORE_MANAGER" &&
    args.staff.assignedStoreId !== row.store_id
  ) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Store Manager can only manage pieces in their assigned store"
    );
  }
  if (
    args.staff.role === "STORE_MANAGER" &&
    args.input.storeId !== undefined &&
    args.input.storeId !== args.staff.assignedStoreId
  ) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Store Manager cannot transfer pieces outside their assigned store"
    );
  }

  if (row.status === "sold" || row.status === "reserved") {
    throw new AppError(
      409,
      "CONFLICT",
      "Cannot modify a reserved or sold piece"
    );
  }

  const nextStoreId = args.input.storeId ?? row.store_id;
  const nextStatus = args.input.status ?? row.status;
  const nextBin =
    args.input.warehouseBinCode !== undefined
      ? args.input.warehouseBinCode
      : row.warehouse_bin_code;

  const isTransfer = nextStoreId !== row.store_id;
  const isStatusChange = nextStatus !== row.status;

  if (isTransfer) {
    if (row.status !== "available") {
      throw new AppError(
        409,
        "CONFLICT",
        "Only available pieces can be transferred between stores"
      );
    }
    const targetStore = await args.env.DB_CORE.prepare(
      `SELECT id, is_active FROM stores WHERE id = ? LIMIT 1`
    )
      .bind(nextStoreId)
      .first<{ id: string; is_active: number }>();
    if (!targetStore) {
      throw new AppError(404, "NOT_FOUND", "Destination store was not found");
    }
    if (targetStore.is_active !== 1) {
      throw new AppError(
        422,
        "UNPROCESSABLE_ENTITY",
        "Destination store is inactive"
      );
    }
  }

  if (isStatusChange) {
    const allowed =
      (row.status === "available" && nextStatus === "written_off") ||
      (row.status === "returned_quarantine" &&
        (nextStatus === "available" || nextStatus === "written_off"));
    if (!allowed) {
      throw new AppError(
        409,
        "CONFLICT",
        `Invalid piece status transition from ${row.status} to ${nextStatus}`
      );
    }
  }

  const stmts: D1PreparedStatement[] = [
    args.env.DB_CORE.prepare(
      `UPDATE pieces
       SET store_id = ?, warehouse_bin_code = ?, status = ?, updated_at_ms = ?
       WHERE id = ?`
    ).bind(nextStoreId, nextBin, nextStatus, nowMs, row.id)
  ];

  // Reconcile store inventory_balances atomically
  if (isTransfer && !isStatusChange) {
    stmts.push(
      args.env.DB_CORE.prepare(
        `UPDATE inventory_balances
         SET available_qty = MAX(0, available_qty - 1), updated_at_ms = ?
         WHERE variant_id = ? AND store_id = ?`
      ).bind(nowMs, row.variant_id, row.store_id)
    );
    const destBal = await args.env.DB_CORE.prepare(
      `SELECT id FROM inventory_balances WHERE variant_id = ? AND store_id = ? LIMIT 1`
    )
      .bind(row.variant_id, nextStoreId)
      .first<{ id: string }>();
    if (destBal) {
      stmts.push(
        args.env.DB_CORE.prepare(
          `UPDATE inventory_balances
           SET available_qty = available_qty + 1, updated_at_ms = ?
           WHERE id = ?`
        ).bind(nowMs, destBal.id)
      );
    } else {
      stmts.push(
        args.env.DB_CORE.prepare(
          `INSERT INTO inventory_balances (
             id, variant_id, store_id, available_qty, reserved_qty, quarantine_qty, updated_at_ms
           ) VALUES (?, ?, ?, 1, 0, 0, ?)`
        ).bind(`inv_${crypto.randomUUID().slice(0, 12)}`, row.variant_id, nextStoreId, nowMs)
      );
    }
  } else if (isStatusChange) {
    if (row.status === "available" && nextStatus === "written_off") {
      stmts.push(
        args.env.DB_CORE.prepare(
          `UPDATE inventory_balances
           SET available_qty = MAX(0, available_qty - 1), updated_at_ms = ?
           WHERE variant_id = ? AND store_id = ?`
        ).bind(nowMs, row.variant_id, row.store_id)
      );
    } else if (row.status === "returned_quarantine" && nextStatus === "available") {
      stmts.push(
        args.env.DB_CORE.prepare(
          `UPDATE inventory_balances
           SET quarantine_qty = MAX(0, quarantine_qty - 1),
               available_qty = available_qty + 1,
               updated_at_ms = ?
           WHERE variant_id = ? AND store_id = ?`
        ).bind(nowMs, row.variant_id, row.store_id)
      );
    } else if (row.status === "returned_quarantine" && nextStatus === "written_off") {
      stmts.push(
        args.env.DB_CORE.prepare(
          `UPDATE inventory_balances
           SET quarantine_qty = MAX(0, quarantine_qty - 1), updated_at_ms = ?
           WHERE variant_id = ? AND store_id = ?`
        ).bind(nowMs, row.variant_id, row.store_id)
      );
    }
  }

  await args.env.DB_CORE.batch(stmts);
  await refreshProductCardSummary(args.env.DB_CORE, row.product_id, nowMs);

  const audit = await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "PIECE_UPDATED",
    entityType: "pieces",
    entityId: row.id,
    before: {
      storeId: row.store_id,
      warehouseBinCode: row.warehouse_bin_code,
      status: row.status
    },
    after: {
      storeId: nextStoreId,
      warehouseBinCode: nextBin,
      status: nextStatus
    },
    requestId: args.requestId,
    nowMs
  });

  await purgeEdgeAndNotifyStorefront({
    env: args.env,
    executionCtx: args.executionCtx,
    namespaces: ["catalogue"],
    revalidate: {
      tags: ["catalogue:products", `product:${row.product_slug}`],
      paths: ["/", `/products/${row.product_slug}`]
    },
    nowMs
  });

  return {
    pieceId: row.id,
    storeId: nextStoreId,
    warehouseBinCode: nextBin,
    status: nextStatus,
    auditEntryHash: audit.entryHash
  };
}
