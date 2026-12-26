import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import {
  AdminTaggedPieceDtoSchema,
  HallmarkRecordInputSchema,
  InventoryBalanceDtoSchema,
  ProductAvailabilityQuerySchema,
  ProductAvailabilityResponseSchema,
  RegisterTaggedPieceRequestSchema,
  SetInventoryBalanceRequestSchema,
  TransferInventoryRequestSchema,
  TransferInventoryResponseSchema
} from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { createRequestCoreDb } from "../../db/core-client";
import { resolveWithEdgeSwr } from "../../lib/edge-cache";
import { AppError } from "../../lib/errors";
import { errRes, jsonBody, jsonRes } from "../../lib/openapi-helpers";
import { requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import {
  attachPieceHallmarkRecord,
  registerAdminTaggedPiece,
  setAdminInventoryBalance,
  transferAdminInventory,
  updateAdminTaggedPiece
} from "./admin.service";
import { getProductAvailabilityBySlug } from "./service";

export const getProductAvailabilityRoute = createRoute({
  method: "get",
  path: "/v1/inventory/availability",
  tags: ["Inventory"],
  summary: "Get stock availability",
  request: { query: ProductAvailabilityQuerySchema },
  responses: {
    200: jsonRes(ProductAvailabilityResponseSchema),
    400: errRes(),
    404: errRes(),
    503: errRes()
  }
});

export function registerInventoryRoutes(app: OpenAPIHono<AppEnv>): void {
  app.openapi(getProductAvailabilityRoute, async (c) => {
    const { productSlug } = c.req.valid("query");
    const data = await resolveWithEdgeSwr(
      c,
      { namespace: "catalogue", ttlSeconds: 15, swrSeconds: 45 },
      async () => {
        const db = createRequestCoreDb(c);
        const availability = await getProductAvailabilityBySlug(
          db,
          productSlug,
          Date.now()
        );
        return validateResponseContract(
          c,
          ProductAvailabilityResponseSchema,
          availability
        );
      }
    );
    return c.json(data, 200);
  });

  // ---- GATE-06 Admin Inventory Balances, Barcoded Pieces & BIS Hallmarks ----
  const setBalanceRoute = createRoute({
    method: "post",
    path: "/v1/admin/inventory/balances",
    tags: ["Admin Inventory & Hallmarks"],
    summary: "Set inventory balance",
    request: { body: jsonBody(SetInventoryBalanceRequestSchema) },
    responses: {
      200: jsonRes(InventoryBalanceDtoSchema),
      401: errRes(),
      403: errRes(),
      404: errRes()
    }
  });

  const registerPieceRoute = createRoute({
    method: "post",
    path: "/v1/admin/inventory/pieces",
    tags: ["Admin Inventory & Hallmarks"],
    summary: "Register tagged piece",
    request: { body: jsonBody(RegisterTaggedPieceRequestSchema) },
    responses: {
      201: jsonRes(AdminTaggedPieceDtoSchema),
      400: errRes(),
      401: errRes(),
      403: errRes(),
      404: errRes(),
      409: errRes(),
      422: errRes()
    }
  });

  const attachHallmarkRoute = createRoute({
    method: "post",
    path: "/v1/admin/inventory/pieces/{pieceId}/hallmark",
    tags: ["Admin Inventory & Hallmarks"],
    summary: "Attach piece hallmark",
    request: {
      params: z.strictObject({ pieceId: z.string().min(1).max(96) }),
      body: jsonBody(HallmarkRecordInputSchema)
    },
    responses: {
      201: jsonRes(AdminTaggedPieceDtoSchema),
      401: errRes(),
      403: errRes(),
      404: errRes(),
      409: errRes()
    }
  });

  app.use(
    "/v1/admin/inventory/overview",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER", "AUDITOR"]
    })
  );

  app.get("/v1/admin/inventory/overview", async (c) => {
    const [balRes, pieceCountsRes, pieceRes, storesRes, varRes, compRow, statsRow, hallmarkCountRow] = await Promise.all([
      c.env.DB_CORE.prepare(
        `SELECT ib.id, ib.variant_id, ib.store_id, ib.available_qty, ib.reserved_qty,
                ib.quarantine_qty, ib.updated_at_ms, pv.sku_code, pv.title AS variant_title,
                pv.size_label, p.slug AS product_slug, p.title AS product_title,
                p.purity, p.status AS product_status, p.inventory_mode,
                s.code AS store_code, s.name AS store_name,
                s.is_online_warehouse, s.is_active AS store_is_active
         FROM inventory_balances ib
         JOIN product_variants pv ON pv.id = ib.variant_id
         JOIN products p ON p.id = pv.product_id
         JOIN stores s ON s.id = ib.store_id
         ORDER BY p.title ASC, s.name ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT pc.variant_id, pc.store_id,
                SUM(CASE WHEN pc.status = 'available' THEN 1 ELSE 0 END) AS available_cnt,
                SUM(CASE WHEN pc.status = 'reserved' THEN 1 ELSE 0 END) AS reserved_cnt,
                SUM(CASE WHEN pc.status = 'returned_quarantine' THEN 1 ELSE 0 END) AS quarantine_cnt,
                SUM(CASE WHEN pc.status = 'sold' THEN 1 ELSE 0 END) AS sold_cnt,
                pv.sku_code, pv.title AS variant_title, pv.size_label,
                p.slug AS product_slug, p.title AS product_title,
                p.purity, p.status AS product_status, p.inventory_mode,
                s.code AS store_code, s.name AS store_name,
                s.is_online_warehouse, s.is_active AS store_is_active,
                MAX(pc.updated_at_ms) AS updated_at_ms
         FROM pieces pc
         JOIN product_variants pv ON pv.id = pc.variant_id
         JOIN products p ON p.id = pv.product_id
         JOIN stores s ON s.id = pc.store_id
         GROUP BY pc.variant_id, pc.store_id`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT pc.id, pc.barcode_tag, pc.product_id, pc.variant_id, pc.store_id, pc.purity,
                pc.gross_weight_mg, pc.less_weight_mg, pc.net_weight_mg, pc.supplier_cost_paise,
                pc.warehouse_bin_code, pc.status, pc.sold_order_id, pc.created_at_ms, pc.updated_at_ms,
                p.title AS product_title, pv.sku_code, s.name AS store_name,
                hr.huid_code, hr.bis_assay_centre_name, hr.bis_licence_no, hr.certified_purity,
                hr.certificate_r2_key, hr.hallmarked_at_ms
         FROM pieces pc
         JOIN products p ON p.id = pc.product_id
         JOIN product_variants pv ON pv.id = pc.variant_id
         JOIN stores s ON s.id = pc.store_id
         LEFT JOIN hallmark_records hr ON hr.piece_id = pc.id
         ORDER BY pc.created_at_ms DESC LIMIT 250`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, code, name, gstin, state_code, pincode, address_json,
                is_online_warehouse, is_pos_enabled, is_active
         FROM stores ORDER BY name ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT pv.id, pv.product_id, pv.sku_code, pv.title, pv.size_label,
                p.slug AS product_slug, p.title AS product_title, p.purity,
                p.status AS product_status, p.inventory_mode
         FROM product_variants pv JOIN products p ON p.id = pv.product_id
         ORDER BY p.title ASC, pv.sort_order ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT silver_hallmark_policy, hallmark_mandatory_weight_mg
         FROM compliance_config WHERE id = 'india_default' LIMIT 1`
      ).first<{ silver_hallmark_policy: string; hallmark_mandatory_weight_mg: number }>(),
      c.env.DB_CORE.prepare(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END), 0) AS available,
           COALESCE(SUM(CASE WHEN status = 'reserved' THEN 1 ELSE 0 END), 0) AS reserved,
           COALESCE(SUM(CASE WHEN status = 'sold' THEN 1 ELSE 0 END), 0) AS sold,
           COALESCE(SUM(CASE WHEN status = 'returned_quarantine' THEN 1 ELSE 0 END), 0) AS quarantine,
           COALESCE(SUM(CASE WHEN status = 'written_off' THEN 1 ELSE 0 END), 0) AS written_off
         FROM pieces`
      ).first<{
        total: number;
        available: number;
        reserved: number;
        sold: number;
        quarantine: number;
        written_off: number;
      }>(),
      c.env.DB_CORE.prepare(
        `SELECT COUNT(*) AS cnt FROM hallmark_records`
      ).first<{ cnt: number }>()
    ]);

    // Reconcile TAGGED_PIECE rows with live authoritative counts from `pieces`
    const pieceMap = new Map<string, Record<string, unknown>>();
    for (const row of pieceCountsRes.results) {
      pieceMap.set(`${String(row.variant_id)}::${String(row.store_id)}`, row);
    }

    const seenTaggedKeys = new Set<string>();
    const balances = balRes.results.map((bal) => {
      if (bal.inventory_mode !== "TAGGED_PIECE") {
        return bal;
      }
      const key = `${String(bal.variant_id)}::${String(bal.store_id)}`;
      seenTaggedKeys.add(key);
      const pc = pieceMap.get(key);
      return {
        ...bal,
        available_qty: Number(pc?.available_cnt ?? 0),
        reserved_qty: Number(pc?.reserved_cnt ?? 0),
        quarantine_qty: Number(pc?.quarantine_cnt ?? 0),
        sold_qty: Number(pc?.sold_cnt ?? 0),
        updated_at_ms: Number(pc?.updated_at_ms ?? bal.updated_at_ms ?? 0)
      };
    });

    for (const [key, pc] of pieceMap.entries()) {
      if (seenTaggedKeys.has(key) || pc.inventory_mode !== "TAGGED_PIECE") {
        continue;
      }
      balances.push({
        id: `pcbal_${String(pc.variant_id)}_${String(pc.store_id)}`,
        variant_id: pc.variant_id,
        store_id: pc.store_id,
        available_qty: Number(pc.available_cnt ?? 0),
        reserved_qty: Number(pc.reserved_cnt ?? 0),
        quarantine_qty: Number(pc.quarantine_cnt ?? 0),
        sold_qty: Number(pc.sold_cnt ?? 0),
        updated_at_ms: Number(pc.updated_at_ms ?? 0),
        sku_code: pc.sku_code,
        variant_title: pc.variant_title,
        size_label: pc.size_label,
        product_slug: pc.product_slug,
        product_title: pc.product_title,
        purity: pc.purity,
        product_status: pc.product_status,
        inventory_mode: pc.inventory_mode,
        store_code: pc.store_code,
        store_name: pc.store_name,
        is_online_warehouse: pc.is_online_warehouse,
        store_is_active: pc.store_is_active
      });
    }

    balances.sort((a, b) => {
      const pCmp = String(a.product_title).localeCompare(String(b.product_title));
      if (pCmp !== 0) return pCmp;
      return String(a.store_name).localeCompare(String(b.store_name));
    });

    c.header("Cache-Control", "private, no-store");
    const totalPieces = Number(statsRow?.total ?? 0);
    const hallmarkedPieces = Number(hallmarkCountRow?.cnt ?? 0);
    return c.json({
      balances,
      pieces: pieceRes.results,
      stores: storesRes.results,
      variants: varRes.results,
      hallmarkPolicy: {
        policy: compRow?.silver_hallmark_policy ?? "MANDATORY_ABOVE_WEIGHT_MG",
        mandatoryWeightMg: Number(compRow?.hallmark_mandatory_weight_mg ?? 2000)
      },
      pieceStats: {
        total: totalPieces,
        available: Number(statsRow?.available ?? 0),
        reserved: Number(statsRow?.reserved ?? 0),
        sold: Number(statsRow?.sold ?? 0),
        quarantine: Number(statsRow?.quarantine ?? 0),
        writtenOff: Number(statsRow?.written_off ?? 0),
        hallmarked: hallmarkedPieces,
        pendingHallmark: Math.max(0, totalPieces - hallmarkedPieces)
      }
    }, 200);
  });

  app.use(
    "/v1/admin/inventory/transfer",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER"]
    })
  );

  app.post("/v1/admin/inventory/transfer", async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const body = TransferInventoryRequestSchema.parse(await c.req.json());
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const transferred = await transferAdminInventory({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, TransferInventoryResponseSchema, transferred),
      200
    );
  });

  app.use(
    "/v1/admin/inventory/balances",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER"]
    })
  );
  app.on(
    "POST",
    "/v1/admin/inventory/pieces",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER"]
    })
  );
  app.use(
    "/v1/admin/inventory/pieces/:pieceId/hallmark",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER"]
    })
  );
  app.use(
    "/v1/admin/inventory/pieces/:pieceId/hallmark/certificate",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER", "AUDITOR"]
    })
  );
  app.on(
    "PATCH",
    "/v1/admin/inventory/pieces/:pieceId",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER"]
    })
  );

  const UpdatePieceSchema = z.strictObject({
    storeId: z.string().min(1).max(96).optional(),
    warehouseBinCode: z.string().trim().min(1).max(64).nullable().optional(),
    status: z.enum(["available", "written_off"]).optional()
  });

  app.patch("/v1/admin/inventory/pieces/:pieceId", async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const pieceId = c.req.param("pieceId");
    const body = UpdatePieceSchema.parse(await c.req.json());
    if (
      body.storeId === undefined &&
      body.warehouseBinCode === undefined &&
      body.status === undefined
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "No piece changes provided");
    }
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const updated = await updateAdminTaggedPiece({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      pieceId,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(updated, 200);
  });

  app.get("/v1/admin/inventory/pieces/:pieceId/hallmark/certificate", async (c) => {
    const pieceId = c.req.param("pieceId");
    const row = await c.env.DB_CORE.prepare(
      `SELECT certificate_r2_key FROM hallmark_records WHERE piece_id = ? LIMIT 1`
    )
      .bind(pieceId)
      .first<{ certificate_r2_key: string | null }>();
    if (!row?.certificate_r2_key) {
      throw new AppError(404, "NOT_FOUND", "Hallmark certificate not found");
    }
    const obj = await c.env.MEDIA_BUCKET.get(row.certificate_r2_key);
    if (!obj) {
      throw new AppError(404, "NOT_FOUND", "Certificate object missing in R2");
    }
    const headers = new Headers();
    headers.set(
      "Content-Type",
      obj.httpMetadata?.contentType ?? "application/octet-stream"
    );
    headers.set("Cache-Control", "private, no-store");
    headers.set("Content-Disposition", "inline");
    return new Response(obj.body, { status: 200, headers });
  });

  app.openapi(setBalanceRoute, async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const body = c.req.valid("json");
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const updated = await setAdminInventoryBalance({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, InventoryBalanceDtoSchema, updated),
      200
    );
  });

  app.openapi(registerPieceRoute, async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const body = c.req.valid("json");
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const registered = await registerAdminTaggedPiece({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, AdminTaggedPieceDtoSchema, registered),
      201
    );
  });

  app.openapi(attachHallmarkRoute, async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const { pieceId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const updated = await attachPieceHallmarkRecord({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      pieceId,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, AdminTaggedPieceDtoSchema, updated),
      201
    );
  });
}
