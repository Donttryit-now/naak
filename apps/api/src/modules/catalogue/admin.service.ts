import { eq } from "drizzle-orm";
import type {
  AdminProductMutationResponse,
  AttachProductMediaRequest,
  CreateAdminProductRequest,
  MediaUploadUrlResponse,
  RequestMediaUploadUrl,
  UpdateAdminProductRequest
} from "@silver/api-contracts";
import type { AuthenticatedStaffContext, WorkerBindings } from "../../bindings";
import type { CoreDb } from "../../db/core-client";
import { products } from "../../db/schema-core";
import { appendAuditLog } from "../../lib/audit-chain";
import { purgeEdgeAndNotifyStorefront } from "../../lib/edge-cache";
import { AppError } from "../../lib/errors";
import { generatePresignedR2UploadUrls } from "../../lib/r2-presign";
import { refreshProductCardSummary } from "./card-summary";
import { mapProductDetail } from "./mapper";
import {
  findCategoryById,
  listActiveVariantsForProduct,
  listMediaForProduct,
  type ProductRow
} from "./repository";

async function findProductById(
  db: CoreDb,
  productId: string
): Promise<ProductRow | undefined> {
  const rows = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  return rows[0];
}

async function buildAdminProductDetail(db: CoreDb, productId: string) {
  const product = await findProductById(db, productId);
  if (!product) {
    throw new AppError(404, "NOT_FOUND", "Product was not found");
  }
  const [category, variants, media] = await Promise.all([
    findCategoryById(db, product.categoryId),
    listActiveVariantsForProduct(db, product.id),
    listMediaForProduct(db, product.id)
  ]);
  if (!category) {
    throw new AppError(404, "NOT_FOUND", "Product category was not found");
  }
  return mapProductDetail(product, category, variants, media);
}

export async function issueAdminMediaUploadUrl(args: {
  readonly env: WorkerBindings;
  readonly staff: AuthenticatedStaffContext;
  readonly input: RequestMediaUploadUrl;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<MediaUploadUrlResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const signed = await generatePresignedR2UploadUrls(
    args.env,
    args.input,
    nowMs
  );

  await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "MEDIA_UPLOAD_URL_ISSUED",
    entityType: "media_uploads",
    entityId: signed.assetId,
    after: {
      purpose: signed.purpose,
      mimeType: signed.mimeType,
      primaryR2Key: signed.primary.r2Key,
      hasMultiSizeVariants: signed.variants !== null
    },
    requestId: args.requestId,
    nowMs
  });

  return signed;
}

export async function createAdminProduct(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly input: CreateAdminProductRequest;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<AdminProductMutationResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const category = await findCategoryById(args.db, args.input.categoryId);
  if (!category) {
    throw new AppError(422, "UNPROCESSABLE_ENTITY", "Unknown categoryId", [
      { path: "categoryId", message: "Category does not exist" }
    ]);
  }

  const existingSlug = await args.env.DB_CORE.prepare(
    "SELECT id FROM products WHERE slug = ? LIMIT 1"
  )
    .bind(args.input.slug)
    .first<{ id: string }>();
  if (existingSlug) {
    throw new AppError(
      409,
      "CONFLICT",
      `Product slug '${args.input.slug}' already exists`
    );
  }

  const productId = `prod_${crypto.randomUUID().slice(0, 12)}`;
  const sortedMedia = [...args.input.media].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
  const initialCardSummary = {
    slug: args.input.slug,
    title: args.input.title,
    purity: args.input.purity,
    netWeightMg: args.input.referenceWeight.netMg,
    inStock: false,
    thumbnailR2Key: sortedMedia[0]?.r2Key400w ?? null
  };

  const publishedAtMs = args.input.status === "ACTIVE" ? nowMs : null;
  const statements: D1PreparedStatement[] = [
    args.env.DB_CORE.prepare(
      `INSERT INTO products (
        id, slug, title, subtitle, description, category_id, primary_collection_id,
        hsn_code, purity, inventory_mode, making_charge_mode, making_charge_value, stone_charge_paise,
        reference_gross_weight_mg, reference_less_weight_mg, reference_net_weight_mg,
        custom_attributes_json, card_summary_json, status, published_at_ms, created_at_ms, updated_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      productId,
      args.input.slug,
      args.input.title,
      args.input.subtitle,
      args.input.description,
      args.input.categoryId,
      args.input.primaryCollectionId,
      args.input.hsnCode,
      args.input.purity,
      args.input.inventoryMode,
      args.input.makingChargeMode,
      args.input.makingChargeValue,
      args.input.stoneChargePaise,
      args.input.referenceWeight.grossMg,
      args.input.referenceWeight.lessMg,
      args.input.referenceWeight.netMg,
      JSON.stringify(args.input.attributes),
      JSON.stringify(initialCardSummary),
      args.input.status,
      publishedAtMs,
      nowMs,
      nowMs
    )
  ];

  for (const variant of args.input.variants) {
    const variantId = `var_${crypto.randomUUID().slice(0, 12)}`;
    statements.push(
      args.env.DB_CORE.prepare(
        `INSERT INTO product_variants (
          id, product_id, sku_code, title, size_label,
          gross_weight_mg, less_weight_mg, net_weight_mg,
          making_charge_override_paise, stone_charge_paise, is_active, sort_order, created_at_ms, updated_at_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
      ).bind(
        variantId,
        productId,
        variant.skuCode,
        variant.title,
        variant.sizeLabel,
        variant.weight.grossMg,
        variant.weight.lessMg,
        variant.weight.netMg,
        variant.makingChargeOverridePaise,
        variant.stoneChargePaise,
        variant.sortOrder,
        nowMs,
        nowMs
      )
    );
  }

  for (const mediaItem of sortedMedia) {
    const mediaId = `med_${crypto.randomUUID().slice(0, 12)}`;
    statements.push(
      args.env.DB_CORE.prepare(
        `INSERT INTO product_media (
          id, product_id, variant_id, r2_key_400w, r2_key_800w, r2_key_1800w,
          mime_type, alt_text, blur_data_url, width_px, height_px, sort_order, created_at_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        mediaId,
        productId,
        mediaItem.variantId,
        mediaItem.r2Key400w,
        mediaItem.r2Key800w,
        mediaItem.r2Key1800w,
        mediaItem.mimeType,
        mediaItem.altText,
        mediaItem.blurDataUrl,
        mediaItem.widthPx,
        mediaItem.heightPx,
        mediaItem.sortOrder,
        nowMs
      )
    );
  }

  try {
    await args.env.DB_CORE.batch(statements);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("UNIQUE constraint failed")) {
      throw new AppError(
        409,
        "CONFLICT",
        "Product slug or variant SKU code already exists"
      );
    }
    throw err;
  }

  const audit = await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "PRODUCT_CREATED",
    entityType: "products",
    entityId: productId,
    after: {
      slug: args.input.slug,
      title: args.input.title,
      purity: args.input.purity,
      status: args.input.status,
      variantCount: args.input.variants.length
    },
    requestId: args.requestId,
    nowMs
  });

  await purgeEdgeAndNotifyStorefront({
    env: args.env,
    executionCtx: args.executionCtx,
    namespaces: ["catalogue"],
    revalidate: {
      tags: ["catalogue:products", `product:${args.input.slug}`],
      paths: ["/", `/products/${args.input.slug}`]
    },
    nowMs
  });

  const detail = await buildAdminProductDetail(args.db, productId);
  return { product: detail, auditEntryHash: audit.entryHash };
}

export async function updateAdminProduct(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly productId: string;
  readonly input: UpdateAdminProductRequest;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<AdminProductMutationResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const existing = await findProductById(args.db, args.productId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Product was not found");
  }

  let nextCategoryId = existing.categoryId;
  if (args.input.categoryId !== undefined && args.input.categoryId !== existing.categoryId) {
    const category = await findCategoryById(args.db, args.input.categoryId);
    if (!category) {
      throw new AppError(422, "UNPROCESSABLE_ENTITY", "Unknown categoryId", [
        { path: "categoryId", message: "Category does not exist" }
      ]);
    }
    nextCategoryId = args.input.categoryId;
  }

  const nextCollectionId =
    args.input.primaryCollectionId !== undefined
      ? args.input.primaryCollectionId
      : existing.primaryCollectionId;
  const nextHsnCode = args.input.hsnCode ?? existing.hsnCode;
  const nextPurity = args.input.purity ?? existing.purity;
  const nextGrossMg =
    args.input.referenceWeight?.grossMg ?? existing.referenceGrossWeightMg;
  const nextLessMg =
    args.input.referenceWeight?.lessMg ?? existing.referenceLessWeightMg;
  const nextNetMg =
    args.input.referenceWeight?.netMg ?? existing.referenceNetWeightMg;

  const nextTitle = args.input.title ?? existing.title;
  const nextSubtitle =
    args.input.subtitle !== undefined ? args.input.subtitle : existing.subtitle;
  const nextDescription = args.input.description ?? existing.description;
  const nextMakingMode =
    args.input.makingChargeMode ?? existing.makingChargeMode;
  const nextMakingValue =
    args.input.makingChargeValue ?? existing.makingChargeValue;
  const nextStonePaise =
    args.input.stoneChargePaise ?? existing.stoneChargePaise;
  const nextAttrsJson =
    args.input.attributes !== undefined
      ? JSON.stringify(args.input.attributes)
      : existing.customAttributesJson;
  const nextStatus = args.input.status ?? existing.status;
  const nextPublishedAtMs =
    nextStatus === "ACTIVE" && existing.publishedAtMs === null
      ? nowMs
      : existing.publishedAtMs;

  const statements: D1PreparedStatement[] = [
    args.env.DB_CORE.prepare(
      `UPDATE products
       SET title = ?,
           subtitle = ?,
           description = ?,
           category_id = ?,
           primary_collection_id = ?,
           hsn_code = ?,
           purity = ?,
           reference_gross_weight_mg = ?,
           reference_less_weight_mg = ?,
           reference_net_weight_mg = ?,
           making_charge_mode = ?,
           making_charge_value = ?,
           stone_charge_paise = ?,
           custom_attributes_json = ?,
           status = ?,
           published_at_ms = ?,
           updated_at_ms = ?
       WHERE id = ?`
    ).bind(
      nextTitle,
      nextSubtitle,
      nextDescription,
      nextCategoryId,
      nextCollectionId,
      nextHsnCode,
      nextPurity,
      nextGrossMg,
      nextLessMg,
      nextNetMg,
      nextMakingMode,
      nextMakingValue,
      nextStonePaise,
      nextAttrsJson,
      nextStatus,
      nextPublishedAtMs,
      nowMs,
      existing.id
    )
  ];

  // Keep single active variant weight strictly aligned with updated product reference weight
  if (args.input.referenceWeight) {
    const activeVars = await listActiveVariantsForProduct(args.db, existing.id);
    if (activeVars.length === 1 && activeVars[0]) {
      statements.push(
        args.env.DB_CORE.prepare(
          `UPDATE product_variants
           SET gross_weight_mg = ?, less_weight_mg = ?, net_weight_mg = ?, updated_at_ms = ?
           WHERE id = ?`
        ).bind(nextGrossMg, nextLessMg, nextNetMg, nowMs, activeVars[0].id)
      );
    }
  }

  await args.env.DB_CORE.batch(statements);

  await refreshProductCardSummary(args.env.DB_CORE, existing.id, nowMs);

  const audit = await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "PRODUCT_UPDATED",
    entityType: "products",
    entityId: existing.id,
    before: {
      title: existing.title,
      categoryId: existing.categoryId,
      purity: existing.purity,
      referenceNetWeightMg: existing.referenceNetWeightMg,
      makingChargeMode: existing.makingChargeMode,
      makingChargeValue: existing.makingChargeValue,
      stoneChargePaise: existing.stoneChargePaise,
      status: existing.status
    },
    after: {
      title: nextTitle,
      categoryId: nextCategoryId,
      purity: nextPurity,
      referenceNetWeightMg: nextNetMg,
      makingChargeMode: nextMakingMode,
      makingChargeValue: nextMakingValue,
      stoneChargePaise: nextStonePaise,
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
      tags: ["catalogue:products", `product:${existing.slug}`],
      paths: ["/", `/products/${existing.slug}`]
    },
    nowMs
  });

  const detail = await buildAdminProductDetail(args.db, existing.id);
  return { product: detail, auditEntryHash: audit.entryHash };
}

export async function attachAdminProductMedia(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly productId: string;
  readonly input: AttachProductMediaRequest;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<AdminProductMutationResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const existing = await findProductById(args.db, args.productId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Product was not found");
  }

  const mediaId = `med_${crypto.randomUUID().slice(0, 12)}`;
  const insertStatements: D1PreparedStatement[] = [];
  if (args.input.sortOrder === 0) {
    insertStatements.push(
      args.env.DB_CORE.prepare(
        `UPDATE product_media SET sort_order = sort_order + 1 WHERE product_id = ?`
      ).bind(existing.id)
    );
  }
  insertStatements.push(
    args.env.DB_CORE.prepare(
      `INSERT INTO product_media (
        id, product_id, variant_id, r2_key_400w, r2_key_800w, r2_key_1800w,
        mime_type, alt_text, blur_data_url, width_px, height_px, sort_order, created_at_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      mediaId,
      existing.id,
      args.input.variantId,
      args.input.r2Key400w,
      args.input.r2Key800w,
      args.input.r2Key1800w,
      args.input.mimeType,
      args.input.altText,
      args.input.blurDataUrl,
      args.input.widthPx,
      args.input.heightPx,
      args.input.sortOrder,
      nowMs
    )
  );
  await args.env.DB_CORE.batch(insertStatements);

  await refreshProductCardSummary(args.env.DB_CORE, existing.id, nowMs);

  const audit = await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "PRODUCT_MEDIA_ATTACHED",
    entityType: "products",
    entityId: existing.id,
    after: {
      mediaId,
      r2Key400w: args.input.r2Key400w,
      r2Key1800w: args.input.r2Key1800w,
      mimeType: args.input.mimeType
    },
    requestId: args.requestId,
    nowMs
  });

  await purgeEdgeAndNotifyStorefront({
    env: args.env,
    executionCtx: args.executionCtx,
    namespaces: ["catalogue"],
    revalidate: {
      tags: ["catalogue:products", `product:${existing.slug}`],
      paths: ["/", `/products/${existing.slug}`]
    },
    nowMs
  });

  const detail = await buildAdminProductDetail(args.db, existing.id);
  return { product: detail, auditEntryHash: audit.entryHash };
}

export async function setPrimaryAdminProductMedia(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly productId: string;
  readonly mediaId: string;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<AdminProductMutationResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const existing = await findProductById(args.db, args.productId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Product was not found");
  }
  const mediaRow = await args.env.DB_CORE.prepare(
    `SELECT id, r2_key_400w FROM product_media WHERE id = ? AND product_id = ? LIMIT 1`
  )
    .bind(args.mediaId, existing.id)
    .first<{ id: string; r2_key_400w: string }>();
  if (!mediaRow) {
    throw new AppError(404, "NOT_FOUND", "Product media item was not found");
  }

  await args.env.DB_CORE.batch([
    args.env.DB_CORE.prepare(
      `UPDATE product_media SET sort_order = sort_order + 1 WHERE product_id = ? AND id != ?`
    ).bind(existing.id, mediaRow.id),
    args.env.DB_CORE.prepare(
      `UPDATE product_media SET sort_order = 0 WHERE id = ? AND product_id = ?`
    ).bind(mediaRow.id, existing.id)
  ]);

  await refreshProductCardSummary(args.env.DB_CORE, existing.id, nowMs);

  const audit = await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "PRODUCT_MEDIA_REORDERED",
    entityType: "products",
    entityId: existing.id,
    after: { primaryMediaId: mediaRow.id, r2Key400w: mediaRow.r2_key_400w },
    requestId: args.requestId,
    nowMs
  });

  await purgeEdgeAndNotifyStorefront({
    env: args.env,
    executionCtx: args.executionCtx,
    namespaces: ["catalogue"],
    revalidate: {
      tags: ["catalogue:products", `product:${existing.slug}`],
      paths: ["/", `/products/${existing.slug}`]
    },
    nowMs
  });

  const detail = await buildAdminProductDetail(args.db, existing.id);
  return { product: detail, auditEntryHash: audit.entryHash };
}

export async function deleteAdminProductMedia(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly productId: string;
  readonly mediaId: string;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<AdminProductMutationResponse> {
  const nowMs = args.nowMs ?? Date.now();
  const existing = await findProductById(args.db, args.productId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Product was not found");
  }
  const mediaRow = await args.env.DB_CORE.prepare(
    `SELECT id, r2_key_400w FROM product_media WHERE id = ? AND product_id = ? LIMIT 1`
  )
    .bind(args.mediaId, existing.id)
    .first<{ id: string; r2_key_400w: string }>();
  if (!mediaRow) {
    throw new AppError(404, "NOT_FOUND", "Product media item was not found");
  }

  await args.env.DB_CORE.prepare(
    `DELETE FROM product_media WHERE id = ? AND product_id = ?`
  )
    .bind(mediaRow.id, existing.id)
    .run();

  await refreshProductCardSummary(args.env.DB_CORE, existing.id, nowMs);

  const audit = await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "PRODUCT_MEDIA_DELETED",
    entityType: "products",
    entityId: existing.id,
    before: { mediaId: mediaRow.id, r2Key400w: mediaRow.r2_key_400w },
    requestId: args.requestId,
    nowMs
  });

  await purgeEdgeAndNotifyStorefront({
    env: args.env,
    executionCtx: args.executionCtx,
    namespaces: ["catalogue"],
    revalidate: {
      tags: ["catalogue:products", `product:${existing.slug}`],
      paths: ["/", `/products/${existing.slug}`]
    },
    nowMs
  });

  const detail = await buildAdminProductDetail(args.db, existing.id);
  return { product: detail, auditEntryHash: audit.entryHash };
}

export async function deleteAdminProduct(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly executionCtx?: Pick<ExecutionContext, "waitUntil">;
  readonly staff: AuthenticatedStaffContext;
  readonly productId: string;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<{ deleted: true; id: string; slug: string }> {
  const nowMs = args.nowMs ?? Date.now();
  const existing = await findProductById(args.db, args.productId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "Product was not found");
  }

  const [orderLineRef, soldPieceRef] = await Promise.all([
    args.env.DB_CORE.prepare(
      `SELECT 1 AS hit FROM order_lines WHERE product_id = ? LIMIT 1`
    )
      .bind(existing.id)
      .first<{ hit: number }>(),
    args.env.DB_CORE.prepare(
      `SELECT 1 AS hit FROM pieces WHERE product_id = ? AND sold_order_id IS NOT NULL LIMIT 1`
    )
      .bind(existing.id)
      .first<{ hit: number }>()
  ]);

  if (orderLineRef?.hit === 1 || soldPieceRef?.hit === 1) {
    throw new AppError(
      409,
      "CONFLICT",
      "Product has historical order records and cannot be deleted; set status to ARCHIVED instead."
    );
  }

  await args.env.DB_CORE.batch([
    args.env.DB_CORE.prepare(
      `DELETE FROM wishlist_items WHERE product_id = ?`
    ).bind(existing.id),
    args.env.DB_CORE.prepare(
      `DELETE FROM cart_items WHERE product_id = ?`
    ).bind(existing.id),
    args.env.DB_CORE.prepare(
      `DELETE FROM hallmark_records WHERE piece_id IN (SELECT id FROM pieces WHERE product_id = ?)`
    ).bind(existing.id),
    args.env.DB_CORE.prepare(
      `DELETE FROM pieces WHERE product_id = ?`
    ).bind(existing.id),
    args.env.DB_CORE.prepare(
      `DELETE FROM inventory_balances WHERE variant_id IN (SELECT id FROM product_variants WHERE product_id = ?)`
    ).bind(existing.id),
    args.env.DB_CORE.prepare(
      `DELETE FROM product_media WHERE product_id = ?`
    ).bind(existing.id),
    args.env.DB_CORE.prepare(
      `DELETE FROM product_variants WHERE product_id = ?`
    ).bind(existing.id),
    args.env.DB_CORE.prepare(
      `DELETE FROM products WHERE id = ?`
    ).bind(existing.id)
  ]);

  await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staff.staffId,
    action: "PRODUCT_DELETED",
    entityType: "products",
    entityId: existing.id,
    before: { slug: existing.slug, title: existing.title, status: existing.status },
    requestId: args.requestId,
    nowMs
  });

  await purgeEdgeAndNotifyStorefront({
    env: args.env,
    executionCtx: args.executionCtx,
    namespaces: ["catalogue"],
    revalidate: {
      tags: ["catalogue:products", `product:${existing.slug}`],
      paths: ["/", `/products/${existing.slug}`]
    },
    nowMs
  });

  return { deleted: true, id: existing.id, slug: existing.slug };
}
