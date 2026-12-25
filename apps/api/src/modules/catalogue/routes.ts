import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import {
  AdminProductMutationResponseSchema,
  AttachProductMediaRequestSchema,
  CatalogueProductListQuerySchema,
  CategoryListResponseSchema,
  CollectionListResponseSchema,
  CreateAdminProductRequestSchema,
  MediaUploadUrlResponseSchema,
  ProductCardPageResponseSchema,
  ProductDetailResponseSchema,
  RequestMediaUploadUrlSchema,
  UpdateAdminProductRequestSchema
} from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { createRequestCoreDb } from "../../db/core-client";
import { appendAuditLog } from "../../lib/audit-chain";
import { loadKeyring } from "../../lib/crypto-keyring";
import {
  purgeEdgeAndNotifyStorefront,
  resolveWithEdgeSwr
} from "../../lib/edge-cache";
import { AppError } from "../../lib/errors";
import { errRes, jsonBody, jsonRes } from "../../lib/openapi-helpers";
import { requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import { getTaxSchedule } from "../pricing/repository";
import {
  attachAdminProductMedia,
  createAdminProduct,
  deleteAdminProduct,
  deleteAdminProductMedia,
  issueAdminMediaUploadUrl,
  setPrimaryAdminProductMedia,
  updateAdminProduct
} from "./admin.service";
import {
  computeIndicativeUnitPricePaise,
  extractNormalizedGendersAndOccasions,
  parseJewelleryAttributes
} from "./mapper";
import {
  getStorefrontCategories,
  getStorefrontCollections,
  getStorefrontProductDetail,
  getStorefrontProductPage
} from "./service";

export const listCategoriesRoute = createRoute({
  method: "get",
  path: "/v1/catalogue/categories",
  tags: ["Catalogue"],
  summary: "List categories",
  responses: { 200: jsonRes(CategoryListResponseSchema) }
});

export const listCollectionsRoute = createRoute({
  method: "get",
  path: "/v1/catalogue/collections",
  tags: ["Catalogue"],
  summary: "List collections",
  responses: { 200: jsonRes(CollectionListResponseSchema) }
});

export const listProductsRoute = createRoute({
  method: "get",
  path: "/v1/catalogue/products",
  tags: ["Catalogue"],
  summary: "List products",
  request: { query: CatalogueProductListQuerySchema },
  responses: {
    200: jsonRes(ProductCardPageResponseSchema),
    400: errRes(),
    503: errRes()
  }
});

export const getProductDetailRoute = createRoute({
  method: "get",
  path: "/v1/catalogue/products/{slug}",
  tags: ["Catalogue"],
  summary: "Get product detail",
  request: {
    params: z.strictObject({ slug: z.string().min(1).max(160) })
  },
  responses: {
    200: jsonRes(ProductDetailResponseSchema),
    404: errRes()
  }
});

export function registerCatalogueRoutes(app: OpenAPIHono<AppEnv>): void {
  app.openapi(listCategoriesRoute, async (c) => {
    const data = await resolveWithEdgeSwr(
      c,
      { namespace: "catalogue", ttlSeconds: 60, swrSeconds: 300 },
      async () => {
        const db = createRequestCoreDb(c);
        const payload = await getStorefrontCategories(db);
        return validateResponseContract(c, CategoryListResponseSchema, payload);
      }
    );
    return c.json(data, 200);
  });

  app.openapi(listCollectionsRoute, async (c) => {
    const data = await resolveWithEdgeSwr(
      c,
      { namespace: "catalogue", ttlSeconds: 60, swrSeconds: 300 },
      async () => {
        const db = createRequestCoreDb(c);
        const payload = await getStorefrontCollections(db);
        return validateResponseContract(
          c,
          CollectionListResponseSchema,
          payload
        );
      }
    );
    return c.json(data, 200);
  });

  app.openapi(listProductsRoute, async (c) => {
    const query = c.req.valid("query");
    const data = await resolveWithEdgeSwr(
      c,
      { namespace: "catalogue", ttlSeconds: 30, swrSeconds: 120 },
      async () => {
        const db = createRequestCoreDb(c);
        const keyring = await loadKeyring(c.env.KEYRING_JSON);
        const page = await getStorefrontProductPage(
          db,
          keyring,
          query,
          Date.now()
        );
        return validateResponseContract(
          c,
          ProductCardPageResponseSchema,
          page
        );
      }
    );
    return c.json(data, 200);
  });

  app.openapi(getProductDetailRoute, async (c) => {
    const { slug } = c.req.valid("param");
    const data = await resolveWithEdgeSwr(
      c,
      { namespace: "catalogue", ttlSeconds: 60, swrSeconds: 300 },
      async () => {
        const db = createRequestCoreDb(c);
        const detail = await getStorefrontProductDetail(db, slug);
        return validateResponseContract(
          c,
          ProductDetailResponseSchema,
          detail
        );
      }
    );
    return c.json(data, 200);
  });

  // ---- GATE-06 Admin Back-Office Media & Catalogue Mutations ----
  const mediaUploadUrlRoute = createRoute({
    method: "post",
    path: "/v1/media/upload-url",
    tags: ["Admin Catalogue & Media"],
    summary: "Create presigned R2 URL",
    request: { body: jsonBody(RequestMediaUploadUrlSchema) },
    responses: {
      200: jsonRes(MediaUploadUrlResponseSchema),
      400: errRes(),
      401: errRes(),
      403: errRes()
    }
  });

  const createAdminProductRoute = createRoute({
    method: "post",
    path: "/v1/admin/catalogue/products",
    tags: ["Admin Catalogue & Media"],
    summary: "Create product",
    request: { body: jsonBody(CreateAdminProductRequestSchema) },
    responses: {
      201: jsonRes(AdminProductMutationResponseSchema),
      400: errRes(),
      401: errRes(),
      403: errRes(),
      409: errRes(),
      422: errRes()
    }
  });

  const updateAdminProductRoute = createRoute({
    method: "patch",
    path: "/v1/admin/catalogue/products/{productId}",
    tags: ["Admin Catalogue & Media"],
    summary: "Update product",
    request: {
      params: z.strictObject({ productId: z.string().min(1).max(96) }),
      body: jsonBody(UpdateAdminProductRequestSchema)
    },
    responses: {
      200: jsonRes(AdminProductMutationResponseSchema),
      401: errRes(),
      403: errRes(),
      404: errRes()
    }
  });

  const attachProductMediaRoute = createRoute({
    method: "post",
    path: "/v1/admin/catalogue/products/{productId}/media",
    tags: ["Admin Catalogue & Media"],
    summary: "Attach product media",
    request: {
      params: z.strictObject({ productId: z.string().min(1).max(96) }),
      body: jsonBody(AttachProductMediaRequestSchema)
    },
    responses: {
      201: jsonRes(AdminProductMutationResponseSchema),
      401: errRes(),
      403: errRes(),
      404: errRes()
    }
  });

  app.use(
    "/v1/media/upload-url",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "DISPATCH_STAFF"]
    })
  );
  app.use(
    "/v1/admin/catalogue/*",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER"]
    })
  );

  // Full admin catalogue read (includes DRAFT/ARCHIVED products, variants, stock, categories, collections)
  app.get("/v1/admin/catalogue/products", async (c) => {
    const nowMs = Date.now();
    const db = createRequestCoreDb(c);
    const [prodRes, varRes, mediaRes, balRes, pieceRes, catRes, colRes, storeRes, rateRow] = await Promise.all([
      c.env.DB_CORE.prepare(
        `SELECT id, slug, title, subtitle, description, category_id, primary_collection_id,
                hsn_code, purity, inventory_mode, making_charge_mode, making_charge_value,
                stone_charge_paise, reference_gross_weight_mg, reference_less_weight_mg,
                reference_net_weight_mg, custom_attributes_json, status, updated_at_ms
         FROM products ORDER BY updated_at_ms DESC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, product_id, sku_code, title, size_label, gross_weight_mg, less_weight_mg,
                net_weight_mg, making_charge_override_paise, stone_charge_paise, is_active, sort_order
         FROM product_variants ORDER BY sort_order ASC, id ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, product_id, r2_key_400w, r2_key_800w, r2_key_1800w, alt_text, sort_order, created_at_ms
         FROM product_media ORDER BY sort_order ASC, created_at_ms DESC, id ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT variant_id, store_id, available_qty, reserved_qty
         FROM inventory_balances`
      ).all<{ variant_id: string; store_id: string; available_qty: number; reserved_qty: number }>(),
      c.env.DB_CORE.prepare(
        `SELECT variant_id, store_id, COUNT(*) AS avail
         FROM pieces WHERE status = 'available' GROUP BY variant_id, store_id`
      ).all<{ variant_id: string; store_id: string; avail: number }>(),
      c.env.DB_CORE.prepare(
        `SELECT id, slug, name, default_hsn_code, return_window_days, is_returnable, sort_order, is_active
         FROM categories ORDER BY sort_order ASC, name ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, slug, title, description, hero_media_r2_key, sort_order, is_active
         FROM collections ORDER BY sort_order ASC, title ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, is_online_warehouse, is_active FROM stores WHERE is_active = 1`
      ).all<{ id: string; is_online_warehouse: number; is_active: number }>(),
      c.env.DB_CORE.prepare(
        `SELECT silver_999_paise_per_gram, silver_990_paise_per_gram, silver_925_paise_per_gram
         FROM metal_rate_snapshots ORDER BY effective_from_ms DESC, created_at_ms DESC LIMIT 1`
      ).first<{ silver_999_paise_per_gram: number; silver_990_paise_per_gram: number; silver_925_paise_per_gram: number }>()
    ]);

    const onlineStoreIds = new Set(
      storeRes.results.filter((s) => s.is_online_warehouse === 1).map((s) => s.id)
    );
    const onlineStoreId = storeRes.results.find((s) => s.is_online_warehouse === 1)?.id ?? null;

    const skuStockByVar = new Map<string, { avail: number; resv: number; onlineAvail: number }>();
    for (const b of balRes.results) {
      const cur = skuStockByVar.get(b.variant_id) ?? { avail: 0, resv: 0, onlineAvail: 0 };
      const avail = Number(b.available_qty ?? 0);
      cur.avail += avail;
      cur.resv += Number(b.reserved_qty ?? 0);
      if (onlineStoreIds.has(b.store_id)) cur.onlineAvail += avail;
      skuStockByVar.set(b.variant_id, cur);
    }

    const pieceStockByVar = new Map<string, { avail: number; onlineAvail: number }>();
    for (const pc of pieceRes.results) {
      const cur = pieceStockByVar.get(pc.variant_id) ?? { avail: 0, onlineAvail: 0 };
      const avail = Number(pc.avail ?? 0);
      cur.avail += avail;
      if (onlineStoreIds.has(pc.store_id)) cur.onlineAvail += avail;
      pieceStockByVar.set(pc.variant_id, cur);
    }

    const modeByProd = new Map<string, string>();
    for (const p of prodRes.results) {
      modeByProd.set(String(p.id), String(p.inventory_mode));
    }

    const varsByProd = new Map<string, Array<Record<string, unknown>>>();
    for (const v of varRes.results) {
      const pid = String(v.product_id);
      const vid = String(v.id);
      const invMode = modeByProd.get(pid);
      const skuSt = skuStockByVar.get(vid) ?? { avail: 0, resv: 0, onlineAvail: 0 };
      const pieceSt = pieceStockByVar.get(vid) ?? { avail: 0, onlineAvail: 0 };
      const avail = invMode === "TAGGED_PIECE" ? pieceSt.avail : skuSt.avail;
      const onlineAvail = invMode === "TAGGED_PIECE" ? pieceSt.onlineAvail : skuSt.onlineAvail;
      const arr = varsByProd.get(pid) ?? [];
      arr.push({
        id: vid,
        skuCode: v.sku_code,
        title: v.title,
        sizeLabel: v.size_label,
        grossWeightMg: v.gross_weight_mg,
        lessWeightMg: v.less_weight_mg,
        netWeightMg: v.net_weight_mg,
        makingChargeOverridePaise: v.making_charge_override_paise,
        stoneChargePaise: v.stone_charge_paise,
        isActive: v.is_active === 1,
        availableQty: avail,
        onlineAvailableQty: onlineAvail,
        reservedQty: skuSt.resv
      });
      varsByProd.set(pid, arr);
    }

    const mediaByProd = new Map<string, Array<Record<string, unknown>>>();
    for (const m of mediaRes.results) {
      const pid = String(m.product_id);
      const arr = mediaByProd.get(pid) ?? [];
      arr.push({
        id: m.id,
        r2Key400w: m.r2_key_400w,
        r2Key800w: m.r2_key_800w,
        r2Key1800w: m.r2_key_1800w,
        altText: m.alt_text,
        sortOrder: m.sort_order
      });
      mediaByProd.set(pid, arr);
    }

    const uniqueHsns = [...new Set(prodRes.results.map((p) => String(p.hsn_code)))];
    const gstBpsByHsn = new Map<string, number>();
    await Promise.all(
      uniqueHsns.map(async (hsn) => {
        const schedule = await getTaxSchedule(db, hsn, nowMs);
        gstBpsByHsn.set(hsn, schedule ? schedule.igstBps : 0);
      })
    );

    const rate999 = rateRow?.silver_999_paise_per_gram ?? 0;
    const rate990 = rateRow?.silver_990_paise_per_gram ?? 0;
    const rate925 = rateRow?.silver_925_paise_per_gram ?? 0;

    const items = prodRes.results.map((p) => {
      const pid = String(p.id);
      const variants = varsByProd.get(pid) ?? [];
      const media = mediaByProd.get(pid) ?? [];
      const netMg = Number(p.reference_net_weight_mg ?? 0);
      const purity = String(p.purity);
      const ratePg = purity === "999" ? rate999 : purity === "990" ? rate990 : rate925;
      const mMode = String(p.making_charge_mode) as "PER_GRAM_PAISE" | "FLAT_PAISE" | "PERCENT_BPS";
      const mVal = Number(p.making_charge_value ?? 0);
      const stonePaise = Number(p.stone_charge_paise ?? 0);
      const hsnCode = String(p.hsn_code);
      const indicativeGstPaise = computeIndicativeUnitPricePaise({
        netWeightMg: netMg,
        ratePerGramPaise: ratePg,
        makingChargeMode: mMode,
        makingChargeValue: mVal,
        makingChargeOverridePaise: null,
        stoneChargePaise: stonePaise,
        gstTotalBps: gstBpsByHsn.get(hsnCode) ?? 0
      });
      const totalAvailable = variants.reduce((s, v) => s + Number(v.availableQty ?? 0), 0);
      const onlineAvailable = variants.reduce((s, v) => s + Number(v.onlineAvailableQty ?? 0), 0);
      const attributes = parseJewelleryAttributes(String(p.custom_attributes_json ?? "{}"));
      const { genders, occasions } = extractNormalizedGendersAndOccasions(attributes);

      return {
        id: pid,
        slug: p.slug,
        title: p.title,
        subtitle: p.subtitle,
        description: p.description,
        categoryId: p.category_id,
        primaryCollectionId: p.primary_collection_id,
        hsnCode,
        purity,
        inventoryMode: p.inventory_mode,
        makingChargeMode: mMode,
        makingChargeValue: mVal,
        stoneChargePaise: stonePaise,
        referenceGrossWeightMg: p.reference_gross_weight_mg,
        referenceLessWeightMg: p.reference_less_weight_mg,
        referenceNetWeightMg: netMg,
        attributes,
        genders,
        occasions,
        status: p.status,
        thumbnailR2Key: media[0]?.r2Key400w ?? null,
        indicativePricePaise: indicativeGstPaise,
        totalAvailableQty: totalAvailable,
        onlineAvailableQty: onlineAvailable,
        inStock: onlineAvailable > 0,
        variants,
        media,
        updatedAt: new Date(Number(p.updated_at_ms ?? nowMs)).toISOString()
      };
    });

    const productCountByCat = new Map<string, number>();
    const productCountByCol = new Map<string, number>();
    for (const p of prodRes.results) {
      const catId = String(p.category_id ?? "");
      if (catId) productCountByCat.set(catId, (productCountByCat.get(catId) ?? 0) + 1);
      const colId = p.primary_collection_id ? String(p.primary_collection_id) : "";
      if (colId) productCountByCol.set(colId, (productCountByCol.get(colId) ?? 0) + 1);
    }

    return c.json({
      onlineStoreId,
      items,
      categories: catRes.results.map((cat) => ({
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        defaultHsnCode: cat.default_hsn_code,
        returnWindowDays: cat.return_window_days,
        isReturnable: cat.is_returnable === 1,
        sortOrder: cat.sort_order,
        isActive: cat.is_active === 1,
        productCount: productCountByCat.get(String(cat.id)) ?? 0
      })),
      collections: colRes.results.map((col) => ({
        id: col.id,
        slug: col.slug,
        title: col.title,
        description: col.description,
        heroMediaR2Key: col.hero_media_r2_key,
        sortOrder: col.sort_order,
        isActive: col.is_active === 1,
        productCount: productCountByCol.get(String(col.id)) ?? 0
      }))
    }, 200);
  });

  const CategoryUpsertSchema = z.strictObject({
    slug: z.string().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    name: z.string().min(2).max(120).optional(),
    defaultHsnCode: z.string().regex(/^[0-9]{4,8}$/).optional(),
    returnWindowDays: z.number().int().min(0).max(90).optional(),
    isReturnable: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(9999).optional(),
    isActive: z.boolean().optional()
  });

  app.post("/v1/admin/catalogue/categories", async (c) => {
    const staff = c.get("authStaff")!;
    if (staff.role === "STORE_MANAGER") throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    const body = CategoryUpsertSchema.parse(await c.req.json());
    if (!body.slug || !body.name) throw new AppError(400, "VALIDATION_ERROR", "slug and name are required");
    const id = `cat_${body.slug.replace(/-/g, "_")}`;
    const nowMs = Date.now();
    try {
      await c.env.DB_CORE.prepare(
        `INSERT INTO categories (id, slug, name, parent_id, default_hsn_code, return_window_days, is_returnable, sort_order, is_active, created_at_ms, updated_at_ms)
         VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        id, body.slug, body.name, body.defaultHsnCode ?? "711311",
        body.returnWindowDays ?? 7, (body.isReturnable ?? true) ? 1 : 0,
        body.sortOrder ?? 10, (body.isActive ?? true) ? 1 : 0, nowMs, nowMs
      ).run();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("UNIQUE constraint failed")) {
        throw new AppError(409, "CONFLICT", "A category with this slug already exists");
      }
      throw err;
    }
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "CATEGORY_UPSERTED",
      entityType: "categories", entityId: id, after: body, requestId: c.get("requestId"), nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      executionCtx: c.executionCtx,
      namespaces: ["catalogue"],
      revalidate: { tags: ["catalogue:categories", "catalogue:products"], paths: ["/"] },
      nowMs
    });
    return c.json({ id, slug: body.slug, name: body.name }, 201);
  });

  app.patch("/v1/admin/catalogue/categories/:categoryId", async (c) => {
    const staff = c.get("authStaff")!;
    if (staff.role === "STORE_MANAGER") throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    const categoryId = c.req.param("categoryId");
    const body = CategoryUpsertSchema.parse(await c.req.json());
    const existing = await c.env.DB_CORE.prepare(
      `SELECT id, slug, name, default_hsn_code, return_window_days, is_returnable, sort_order, is_active FROM categories WHERE id = ? LIMIT 1`
    ).bind(categoryId).first<Record<string, unknown>>();
    if (!existing) throw new AppError(404, "NOT_FOUND", "Category not found");
    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `UPDATE categories SET slug=?, name=?, default_hsn_code=?, return_window_days=?, is_returnable=?, sort_order=?, is_active=?, updated_at_ms=? WHERE id=?`
    ).bind(
      body.slug ?? existing.slug, body.name ?? existing.name,
      body.defaultHsnCode ?? existing.default_hsn_code,
      body.returnWindowDays ?? existing.return_window_days,
      body.isReturnable !== undefined ? (body.isReturnable ? 1 : 0) : existing.is_returnable,
      body.sortOrder ?? existing.sort_order,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active,
      nowMs, categoryId
    ).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "CATEGORY_UPSERTED",
      entityType: "categories", entityId: categoryId, before: existing, after: body, requestId: c.get("requestId"), nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      executionCtx: c.executionCtx,
      namespaces: ["catalogue"],
      revalidate: { tags: ["catalogue:categories", "catalogue:products"], paths: ["/", "/categories/all"] },
      nowMs
    });
    return c.json({ id: categoryId, updated: true }, 200);
  });

  app.delete("/v1/admin/catalogue/categories/:categoryId", async (c) => {
    const staff = c.get("authStaff")!;
    if (staff.role === "STORE_MANAGER") throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    const categoryId = c.req.param("categoryId");
    const existing = await c.env.DB_CORE.prepare(
      `SELECT id, slug, name FROM categories WHERE id = ? LIMIT 1`
    ).bind(categoryId).first<{ id: string; slug: string; name: string }>();
    if (!existing) throw new AppError(404, "NOT_FOUND", "Category not found");

    const prodRef = await c.env.DB_CORE.prepare(
      `SELECT 1 AS hit FROM products WHERE category_id = ? LIMIT 1`
    ).bind(categoryId).first<{ hit: number }>();
    if (prodRef?.hit === 1) {
      throw new AppError(
        409,
        "CONFLICT",
        "Category still has products assigned. Reassign or delete those products first, or hide this category instead."
      );
    }

    const childRef = await c.env.DB_CORE.prepare(
      `SELECT 1 AS hit FROM categories WHERE parent_id = ? LIMIT 1`
    ).bind(categoryId).first<{ hit: number }>();

    const statements: D1PreparedStatement[] = [];
    if (childRef?.hit === 1) {
      statements.push(
        c.env.DB_CORE.prepare(`UPDATE categories SET parent_id = NULL WHERE parent_id = ?`).bind(categoryId)
      );
    }
    statements.push(
      c.env.DB_CORE.prepare(`DELETE FROM categories WHERE id = ?`).bind(categoryId)
    );
    await c.env.DB_CORE.batch(statements);

    const nowMs = Date.now();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "CATEGORY_DELETED",
      entityType: "categories", entityId: categoryId, before: existing, requestId: c.get("requestId"), nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      executionCtx: c.executionCtx,
      namespaces: ["catalogue"],
      revalidate: { tags: ["catalogue:categories", "catalogue:products"], paths: ["/", "/categories/all"] },
      nowMs
    });
    return c.json({ deleted: true, id: categoryId }, 200);
  });

  const CollectionUpsertSchema = z.strictObject({
    slug: z.string().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    title: z.string().min(2).max(160).optional(),
    description: z.string().max(1000).nullable().optional(),
    heroMediaR2Key: z.string().max(256).nullable().optional(),
    sortOrder: z.number().int().min(0).max(9999).optional(),
    isActive: z.boolean().optional()
  });

  app.post("/v1/admin/catalogue/collections", async (c) => {
    const staff = c.get("authStaff")!;
    if (staff.role === "STORE_MANAGER") throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    const body = CollectionUpsertSchema.parse(await c.req.json());
    if (!body.slug || !body.title) throw new AppError(400, "VALIDATION_ERROR", "slug and title are required");
    const id = `col_${body.slug.replace(/-/g, "_")}`;
    const nowMs = Date.now();
    try {
      await c.env.DB_CORE.prepare(
        `INSERT INTO collections (id, slug, title, description, hero_media_r2_key, hero_blur_data_url, sort_order, is_active, created_at_ms, updated_at_ms)
         VALUES (?, ?, ?, ?, ?, 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', ?, ?, ?, ?)`
      ).bind(
        id, body.slug, body.title, body.description ?? "", body.heroMediaR2Key ?? null,
        body.sortOrder ?? 10, (body.isActive ?? true) ? 1 : 0, nowMs, nowMs
      ).run();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("UNIQUE constraint failed")) {
        throw new AppError(409, "CONFLICT", "A collection with this slug already exists");
      }
      throw err;
    }
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "COLLECTION_UPSERTED",
      entityType: "collections", entityId: id, after: body, requestId: c.get("requestId"), nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      executionCtx: c.executionCtx,
      namespaces: ["catalogue"],
      revalidate: { tags: ["catalogue:collections", "catalogue:products"], paths: ["/"] },
      nowMs
    });
    return c.json({ id, slug: body.slug, title: body.title }, 201);
  });

  app.patch("/v1/admin/catalogue/collections/:collectionId", async (c) => {
    const staff = c.get("authStaff")!;
    if (staff.role === "STORE_MANAGER") throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    const collectionId = c.req.param("collectionId");
    const body = CollectionUpsertSchema.parse(await c.req.json());
    const existing = await c.env.DB_CORE.prepare(
      `SELECT id, slug, title, description, hero_media_r2_key, sort_order, is_active FROM collections WHERE id = ? LIMIT 1`
    ).bind(collectionId).first<Record<string, unknown>>();
    if (!existing) throw new AppError(404, "NOT_FOUND", "Collection not found");
    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `UPDATE collections SET slug=?, title=?, description=?, hero_media_r2_key=?, sort_order=?, is_active=?, updated_at_ms=? WHERE id=?`
    ).bind(
      body.slug ?? existing.slug, body.title ?? existing.title,
      body.description !== undefined ? body.description : existing.description,
      body.heroMediaR2Key !== undefined ? body.heroMediaR2Key : existing.hero_media_r2_key,
      body.sortOrder ?? existing.sort_order,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active,
      nowMs, collectionId
    ).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "COLLECTION_UPSERTED",
      entityType: "collections", entityId: collectionId, before: existing, after: body, requestId: c.get("requestId"), nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      executionCtx: c.executionCtx,
      namespaces: ["catalogue"],
      revalidate: { tags: ["catalogue:collections", "catalogue:products"], paths: ["/", "/collections/all"] },
      nowMs
    });
    return c.json({ id: collectionId, updated: true }, 200);
  });

  app.delete("/v1/admin/catalogue/collections/:collectionId", async (c) => {
    const staff = c.get("authStaff")!;
    if (staff.role === "STORE_MANAGER") throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    const collectionId = c.req.param("collectionId");
    const existing = await c.env.DB_CORE.prepare(
      `SELECT id, slug, title FROM collections WHERE id = ? LIMIT 1`
    ).bind(collectionId).first<{ id: string; slug: string; title: string }>();
    if (!existing) throw new AppError(404, "NOT_FOUND", "Collection not found");

    const nowMs = Date.now();
    await c.env.DB_CORE.batch([
      c.env.DB_CORE.prepare(
        `UPDATE products SET primary_collection_id = NULL, updated_at_ms = ? WHERE primary_collection_id = ?`
      ).bind(nowMs, collectionId),
      c.env.DB_CORE.prepare(
        `DELETE FROM collections WHERE id = ?`
      ).bind(collectionId)
    ]);

    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "COLLECTION_DELETED",
      entityType: "collections", entityId: collectionId, before: existing, requestId: c.get("requestId"), nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      executionCtx: c.executionCtx,
      namespaces: ["catalogue"],
      revalidate: { tags: ["catalogue:collections", "catalogue:products"], paths: ["/", "/collections/all"] },
      nowMs
    });
    return c.json({ deleted: true, id: collectionId }, 200);
  });

  app.delete("/v1/admin/catalogue/products/:productId", async (c) => {
    const staff = c.get("authStaff")!;
    if (staff.role === "STORE_MANAGER") {
      throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    }
    const productId = c.req.param("productId");
    const res = await deleteAdminProduct({
      env: c.env,
      db: createRequestCoreDb(c),
      executionCtx: c.executionCtx,
      staff,
      productId,
      requestId: c.get("requestId")
    });
    return c.json(res, 200);
  });

  app.patch("/v1/admin/catalogue/products/:productId/media/:mediaId", async (c) => {
    const staff = c.get("authStaff")!;
    if (staff.role === "STORE_MANAGER") {
      throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    }
    const productId = c.req.param("productId");
    const mediaId = c.req.param("mediaId");
    const updated = await setPrimaryAdminProductMedia({
      env: c.env,
      db: createRequestCoreDb(c),
      executionCtx: c.executionCtx,
      staff,
      productId,
      mediaId,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, AdminProductMutationResponseSchema, updated),
      200
    );
  });

  app.delete("/v1/admin/catalogue/products/:productId/media/:mediaId", async (c) => {
    const staff = c.get("authStaff")!;
    if (staff.role === "STORE_MANAGER") {
      throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    }
    const productId = c.req.param("productId");
    const mediaId = c.req.param("mediaId");
    const updated = await deleteAdminProductMedia({
      env: c.env,
      db: createRequestCoreDb(c),
      executionCtx: c.executionCtx,
      staff,
      productId,
      mediaId,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, AdminProductMutationResponseSchema, updated),
      200
    );
  });

  app.openapi(mediaUploadUrlRoute, async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const body = c.req.valid("json");
    const signed = await issueAdminMediaUploadUrl({
      env: c.env,
      staff,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, MediaUploadUrlResponseSchema, signed),
      200
    );
  });

  app.openapi(createAdminProductRoute, async (c) => {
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
    const created = await createAdminProduct({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, AdminProductMutationResponseSchema, created),
      201
    );
  });

  app.openapi(updateAdminProductRoute, async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const { productId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const updated = await updateAdminProduct({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      productId,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, AdminProductMutationResponseSchema, updated),
      200
    );
  });

  app.openapi(attachProductMediaRoute, async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const { productId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const updated = await attachAdminProductMedia({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      productId,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, AdminProductMutationResponseSchema, updated),
      201
    );
  });

  // ---- Native R2 Direct Image Upload (Staff) + Allowlisted Public Read ----
  const DIRECT_IMAGE_EXT: Readonly<Record<string, string>> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif"
  };

  const DIRECT_UPLOAD_FOLDER: Readonly<Record<string, string>> = {
    PRODUCT_MEDIA: "products",
    COLLECTION_HERO: "collections",
    HALLMARK_CERT: "hallmarks",
    DISPATCH_PROOF: "dispatch",
    RETURN_UNBOXING: "returns"
  };

  function hasValidImageMagic(bytes: Uint8Array, mime: string): boolean {
    if (bytes.byteLength < 12) return false;
    if (mime === "image/jpeg") {
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }
    if (mime === "image/png") {
      return (
        bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
        bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
      );
    }
    if (mime === "image/webp") {
      return (
        bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
        bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
      );
    }
    if (mime === "image/avif") {
      return bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
    }
    return false;
  }

  app.use(
    "/v1/admin/media/upload",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "DISPATCH_STAFF"]
    })
  );

  app.post("/v1/admin/media/upload", async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const contentType = (c.req.header("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
    const ext = DIRECT_IMAGE_EXT[contentType];
    if (!ext) {
      throw new AppError(400, "VALIDATION_ERROR", "Only image/jpeg, image/png, image/webp, and image/avif are allowed");
    }
    const rawPurpose = c.req.query("purpose") ?? "PRODUCT_MEDIA";
    const purpose = rawPurpose in DIRECT_UPLOAD_FOLDER ? rawPurpose : "PRODUCT_MEDIA";
    const folder = DIRECT_UPLOAD_FOLDER[purpose] ?? "products";
    const buffer = await c.req.arrayBuffer();
    if (buffer.byteLength < 1 || buffer.byteLength > 5 * 1024 * 1024) {
      throw new AppError(400, "VALIDATION_ERROR", "Image size must be between 1 byte and 5 MB");
    }
    if (!hasValidImageMagic(new Uint8Array(buffer), contentType)) {
      throw new AppError(400, "VALIDATION_ERROR", "Uploaded file does not match its declared image type");
    }
    const r2Key = `${folder}/${crypto.randomUUID()}.${ext}`;
    await c.env.MEDIA_BUCKET.put(r2Key, buffer, {
      httpMetadata: {
        contentType,
        cacheControl: "public, max-age=31536000, immutable"
      }
    });
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF",
      actorId: staff.staffId,
      action: "MEDIA_UPLOADED_DIRECT",
      entityType: "media_uploads",
      entityId: r2Key,
      after: { r2Key, mimeType: contentType, bytes: buffer.byteLength, purpose },
      requestId: c.get("requestId"),
      nowMs: Date.now()
    });
    return c.json(
      { r2Key, mimeType: contentType, bytes: buffer.byteLength, publicPath: `/v1/media/${r2Key}` },
      201
    );
  });

  app.get("/v1/media/*", async (c) => {
    const pathname = new URL(c.req.url).pathname;
    const key = decodeURIComponent(pathname.replace(/^\/v1\/media\//, ""));
    if (
      !key ||
      key.includes("..") ||
      (!key.startsWith("products/") && !key.startsWith("collections/"))
    ) {
      throw new AppError(404, "NOT_FOUND", "Media object not found");
    }
    const obj = await c.env.MEDIA_BUCKET.get(key);
    if (!obj) {
      throw new AppError(404, "NOT_FOUND", "Media object not found");
    }
    return new Response(obj.body, {
      status: 200,
      headers: {
        "Content-Type": obj.httpMetadata?.contentType || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
        "Cross-Origin-Resource-Policy": "cross-origin",
        "X-Content-Type-Options": "nosniff",
        "ETag": obj.httpEtag
      }
    });
  });
}
