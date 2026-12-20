import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import { ActivePromotionsResponseSchema } from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { createRequestCoreDb } from "../../db/core-client";
import { appendAuditLog } from "../../lib/audit-chain";
import { purgeEdgeAndNotifyStorefront, resolveWithEdgeSwr } from "../../lib/edge-cache";
import { AppError } from "../../lib/errors";
import { requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import { getActiveStorefrontPromotions } from "./service";

export const listActivePromotionsRoute = createRoute({
  method: "get",
  path: "/v1/promotions/active",
  tags: ["Promotions"],
  summary:
    "List currently active Storefront promotions (Edge SWR cached, zero internal usage counters)",
  responses: {
    200: {
      description: "Active promotions",
      content: {
        "application/json": { schema: ActivePromotionsResponseSchema }
      }
    }
  }
});

export function registerPromotionsRoutes(app: OpenAPIHono<AppEnv>): void {
  app.openapi(listActivePromotionsRoute, async (c) => {
    const data = await resolveWithEdgeSwr(
      c,
      { namespace: "promotions", ttlSeconds: 60, swrSeconds: 300 },
      async () => {
        const db = createRequestCoreDb(c);
        const payload = await getActiveStorefrontPromotions(db, Date.now());
        return validateResponseContract(
          c,
          ActivePromotionsResponseSchema,
          payload
        );
      }
    );
    return c.json(data, 200);
  });

  app.use(
    "/v1/admin/promotions",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER"] })
  );
  app.use(
    "/v1/admin/promotions/*",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER"] })
  );

  app.get("/v1/admin/promotions", async (c) => {
    const rows = await c.env.DB_CORE.prepare(
      `SELECT id, code, title, discount_kind, discount_value, min_order_paise,
              max_discount_paise, usage_limit_total, usage_count, starts_at_ms,
              ends_at_ms, is_active, updated_at_ms
       FROM promotions ORDER BY created_at_ms DESC`
    ).all<Record<string, unknown>>();
    return c.json({ items: rows.results }, 200);
  });

  const PromoCreateSchema = z.strictObject({
    code: z.string().min(2).max(40).regex(/^[A-Z0-9_-]+$/),
    title: z.string().min(2).max(120),
    discountKind: z.enum(["FLAT_PAISE", "PERCENT_BPS", "MAKING_CHARGE_PERCENT_BPS"]),
    discountValue: z.number().int().positive().max(10_000_000),
    minOrderPaise: z.number().int().min(0).default(0),
    maxDiscountPaise: z.number().int().positive().nullable().default(null),
    usageLimitTotal: z.number().int().positive().nullable().default(null),
    endsAtMs: z.number().int().positive().nullable().default(null),
    isActive: z.boolean().default(true)
  });

  app.post("/v1/admin/promotions", async (c) => {
    const staff = c.get("authStaff")!;
    const body = PromoCreateSchema.parse(await c.req.json());
    const id = `promo_${crypto.randomUUID().slice(0, 10)}`;
    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `INSERT INTO promotions (
         id, code, title, discount_kind, discount_value, min_order_paise, max_discount_paise,
         usage_limit_total, usage_count, starts_at_ms, ends_at_ms, is_active, created_at_ms, updated_at_ms
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`
    ).bind(
      id, body.code, body.title, body.discountKind, body.discountValue,
      body.minOrderPaise, body.maxDiscountPaise, body.usageLimitTotal,
      nowMs, body.endsAtMs, body.isActive ? 1 : 0, nowMs, nowMs
    ).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "PROMOTION_CREATED",
      entityType: "promotions", entityId: id, after: body, requestId: c.get("requestId"), nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      namespaces: ["promotions"],
      revalidate: { tags: ["promotions"], paths: ["/"] },
      nowMs
    });
    return c.json({ id, code: body.code }, 201);
  });

  const PromoPatchSchema = z.strictObject({
    title: z.string().min(2).max(120).optional(),
    discountValue: z.number().int().positive().max(10_000_000).optional(),
    minOrderPaise: z.number().int().min(0).optional(),
    maxDiscountPaise: z.number().int().positive().nullable().optional(),
    usageLimitTotal: z.number().int().positive().nullable().optional(),
    endsAtMs: z.number().int().positive().nullable().optional(),
    isActive: z.boolean().optional()
  });

  app.patch("/v1/admin/promotions/:promotionId", async (c) => {
    const staff = c.get("authStaff")!;
    const promotionId = c.req.param("promotionId");
    const body = PromoPatchSchema.parse(await c.req.json());
    const cur = await c.env.DB_CORE.prepare(
      `SELECT * FROM promotions WHERE id = ? LIMIT 1`
    ).bind(promotionId).first<Record<string, unknown>>();
    if (!cur) throw new AppError(404, "NOT_FOUND", "Promotion not found");
    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `UPDATE promotions SET title=?, discount_value=?, min_order_paise=?, max_discount_paise=?,
         usage_limit_total=?, ends_at_ms=?, is_active=?, updated_at_ms=? WHERE id=?`
    ).bind(
      body.title ?? cur.title, body.discountValue ?? cur.discount_value,
      body.minOrderPaise ?? cur.min_order_paise,
      body.maxDiscountPaise !== undefined ? body.maxDiscountPaise : cur.max_discount_paise,
      body.usageLimitTotal !== undefined ? body.usageLimitTotal : cur.usage_limit_total,
      body.endsAtMs !== undefined ? body.endsAtMs : cur.ends_at_ms,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : cur.is_active,
      nowMs, promotionId
    ).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "PROMOTION_UPDATED",
      entityType: "promotions", entityId: promotionId, before: cur, after: body, requestId: c.get("requestId"), nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      namespaces: ["promotions"],
      revalidate: { tags: ["promotions"], paths: ["/"] },
      nowMs
    });
    return c.json({ id: promotionId, updated: true }, 200);
  });
}
