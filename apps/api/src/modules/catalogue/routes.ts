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
import { resolveWithEdgeSwr } from "../../lib/edge-cache";
import { AppError } from "../../lib/errors";
import { errRes, jsonBody, jsonRes } from "../../lib/openapi-helpers";
import { requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import {
  attachAdminProductMedia,
  createAdminProduct,
  issueAdminMediaUploadUrl,
  updateAdminProduct
} from "./admin.service";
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
    const [prodRes, varRes, mediaRes, balRes, catRes, colRes, rateRow] = await Promise.all([
      c.env.DB_CORE.prepare(
        `SELECT id, slug, title, subtitle, description, category_id, primary_collection_id,
                hsn_code, purity, inventory_mode, making_charge_mode, making_charge_value,
                stone_charge_paise, reference_gross_weight_mg, reference_less_weight_mg,
                reference_net_weight_mg, status, updated_at_ms
         FROM products ORDER BY updated_at_ms DESC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, product_id, sku_code, title, size_label, gross_weight_mg, less_weight_mg,
                net_weight_mg, making_charge_override_paise, stone_charge_paise, is_active, sort_order
         FROM product_variants ORDER BY sort_order ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, product_id, r2_key_400w, r2_key_800w, r2_key_1800w, alt_text, sort_order
         FROM product_media ORDER BY sort_order ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT variant_id, SUM(available_qty) AS avail, SUM(reserved_qty) AS resv
         FROM inventory_balances GROUP BY variant_id`
      ).all<{ variant_id: string; avail: number; resv: number }>(),
      c.env.DB_CORE.prepare(
        `SELECT id, slug, name, default_hsn_code, return_window_days, is_returnable, sort_order, is_active
         FROM categories ORDER BY sort_order ASC, name ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, slug, title, description, hero_media_r2_key, sort_order, is_active
         FROM collections ORDER BY sort_order ASC, title ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT silver_999_paise_per_gram, silver_990_paise_per_gram, silver_925_paise_per_gram
         FROM metal_rate_snapshots ORDER BY effective_from_ms DESC, created_at_ms DESC LIMIT 1`
      ).first<{ silver_999_paise_per_gram: number; silver_990_paise_per_gram: number; silver_925_paise_per_gram: number }>()
    ]);

    const stockByVar = new Map<string, { avail: number; resv: number }>();
    for (const b of balRes.results) stockByVar.set(b.variant_id, { avail: Number(b.avail ?? 0), resv: Number(b.resv ?? 0) });

    const varsByProd = new Map<string, Array<Record<string, unknown>>>();
    for (const v of varRes.results) {
      const pid = String(v.product_id);
      const st = stockByVar.get(String(v.id)) ?? { avail: 0, resv: 0 };
      const arr = varsByProd.get(pid) ?? [];
      arr.push({
        id: v.id,
        skuCode: v.sku_code,
        title: v.title,
        sizeLabel: v.size_label,
        grossWeightMg: v.gross_weight_mg,
        lessWeightMg: v.less_weight_mg,
        netWeightMg: v.net_weight_mg,
        makingChargeOverridePaise: v.making_charge_override_paise,
        stoneChargePaise: v.stone_charge_paise,
        isActive: v.is_active === 1,
        availableQty: st.avail,
        reservedQty: st.resv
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
      const metalPaise = Math.round((netMg * ratePg) / 1000);
      const mMode = String(p.making_charge_mode);
      const mVal = Number(p.making_charge_value ?? 0);
      const makingPaise =
        mMode === "PER_GRAM_PAISE"
          ? Math.round((netMg * mVal) / 1000)
          : mMode === "PERCENT_BPS"
            ? Math.round((metalPaise * mVal) / 10000)
            : mVal;
      const stonePaise = Number(p.stone_charge_paise ?? 0);
      const indicativeGstPaise = Math.round((metalPaise + makingPaise + stonePaise) * 1.03);
      const totalAvailable = variants.reduce((s, v) => s + Number(v.availableQty ?? 0), 0);

      return {
        id: pid,
        slug: p.slug,
        title: p.title,
        subtitle: p.subtitle,
        description: p.description,
        categoryId: p.category_id,
        primaryCollectionId: p.primary_collection_id,
        hsnCode: p.hsn_code,
        purity,
        inventoryMode: p.inventory_mode,
        makingChargeMode: mMode,
        makingChargeValue: mVal,
        stoneChargePaise: stonePaise,
        referenceGrossWeightMg: p.reference_gross_weight_mg,
        referenceLessWeightMg: p.reference_less_weight_mg,
        referenceNetWeightMg: netMg,
        status: p.status,
        thumbnailR2Key: media[0]?.r2Key400w ?? null,
        indicativePricePaise: indicativeGstPaise,
        totalAvailableQty: totalAvailable,
        variants,
        media,
        updatedAt: new Date(Number(p.updated_at_ms ?? nowMs)).toISOString()
      };
    });

    return c.json({
      items,
      categories: catRes.results.map((cat) => ({
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        defaultHsnCode: cat.default_hsn_code,
        returnWindowDays: cat.return_window_days,
        isReturnable: cat.is_returnable === 1,
        sortOrder: cat.sort_order,
        isActive: cat.is_active === 1
      })),
      collections: colRes.results.map((col) => ({
        id: col.id,
        slug: col.slug,
        title: col.title,
        description: col.description,
        heroMediaR2Key: col.hero_media_r2_key,
        sortOrder: col.sort_order,
        isActive: col.is_active === 1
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
    await c.env.DB_CORE.prepare(
      `INSERT INTO categories (id, slug, name, parent_id, default_hsn_code, return_window_days, is_returnable, sort_order, is_active, created_at_ms, updated_at_ms)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id, body.slug, body.name, body.defaultHsnCode ?? "711311",
      body.returnWindowDays ?? 7, (body.isReturnable ?? true) ? 1 : 0,
      body.sortOrder ?? 10, (body.isActive ?? true) ? 1 : 0, nowMs, nowMs
    ).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "CATEGORY_UPSERTED",
      entityType: "categories", entityId: id, after: body, requestId: c.get("requestId"), nowMs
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
    return c.json({ id: categoryId, updated: true }, 200);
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
    await c.env.DB_CORE.prepare(
      `INSERT INTO collections (id, slug, title, description, hero_media_r2_key, hero_blur_data_url, sort_order, is_active, created_at_ms, updated_at_ms)
       VALUES (?, ?, ?, ?, ?, 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', ?, ?, ?, ?)`
    ).bind(
      id, body.slug, body.title, body.description ?? "", body.heroMediaR2Key ?? null,
      body.sortOrder ?? 10, (body.isActive ?? true) ? 1 : 0, nowMs, nowMs
    ).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "COLLECTION_UPSERTED",
      entityType: "collections", entityId: id, after: body, requestId: c.get("requestId"), nowMs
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
    return c.json({ id: collectionId, updated: true }, 200);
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
    "image/webp": "webp",
    "image/avif": "avif"
  };

  function hasValidImageMagic(bytes: Uint8Array, mime: string): boolean {
    if (bytes.byteLength < 12) return false;
    if (mime === "image/jpeg") {
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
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
      throw new AppError(400, "VALIDATION_ERROR", "Only image/jpeg, image/webp, and image/avif are allowed");
    }
    const purpose = c.req.query("purpose") === "COLLECTION_HERO" ? "COLLECTION_HERO" : "PRODUCT_MEDIA";
    const folder = purpose === "COLLECTION_HERO" ? "collections" : "products";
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
