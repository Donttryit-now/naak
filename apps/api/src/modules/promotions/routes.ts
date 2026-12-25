import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import {
  ActivePromotionsResponseSchema,
  CheckoutEligiblePromotionsResponseSchema
} from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { createRequestCoreDb } from "../../db/core-client";
import { appendAuditLog } from "../../lib/audit-chain";
import { purgeEdgeAndNotifyStorefront, resolveWithEdgeSwr } from "../../lib/edge-cache";
import { AppError } from "../../lib/errors";
import { requireCustomer, requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import { normalizeAllowedEmails, parseAllowedEmails } from "./eligibility";
import {
  getActiveStorefrontPromotions,
  getCustomerAvailablePromotions
} from "./service";

export const listActivePromotionsRoute = createRoute({
  method: "get",
  path: "/v1/promotions/active",
  tags: ["Promotions"],
  summary:
    "List currently active PUBLIC Storefront promotions (Edge SWR cached, zero internal usage counters)",
  responses: {
    200: {
      description: "Active public promotions",
      content: {
        "application/json": { schema: ActivePromotionsResponseSchema }
      }
    }
  }
});

function assertPromotionRules(input: {
  discountKind: "FLAT_PAISE" | "PERCENT_BPS" | "MAKING_CHARGE_PERCENT_BPS";
  discountValue: number;
  startsAtMs: number;
  endsAtMs: number | null;
  visibility: "PUBLIC" | "PRIVATE";
  allowedEmails: string[];
}): void {
  if (input.discountKind !== "FLAT_PAISE" && input.discountValue > 10_000) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Percentage discount cannot exceed 100%."
    );
  }
  if (input.endsAtMs !== null && input.endsAtMs <= input.startsAtMs) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Expiry date must be after start date."
    );
  }
  if (input.visibility === "PRIVATE" && input.allowedEmails.length === 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Private coupons require at least one customer email address."
    );
  }
}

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

  app.use("/v1/promotions/available", requireCustomer());
  app.get("/v1/promotions/available", async (c) => {
    const customer = c.get("authCustomer")!;
    const db = createRequestCoreDb(c);
    const payload = await getCustomerAvailablePromotions(
      c.env,
      db,
      customer.customerId,
      Date.now()
    );
    const validated = validateResponseContract(
      c,
      CheckoutEligiblePromotionsResponseSchema,
      payload
    );
    c.header("Cache-Control", "private, no-store");
    return c.json(validated, 200);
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
              max_discount_paise, usage_limit_total, usage_limit_per_customer,
              usage_count, visibility, allowed_emails_json,
              starts_at_ms, ends_at_ms, is_active, created_at_ms, updated_at_ms
       FROM promotions ORDER BY created_at_ms DESC`
    ).all<Record<string, unknown>>();
    const items = rows.results.map((row) => ({
      ...row,
      allowed_emails: parseAllowedEmails(
        typeof row.allowed_emails_json === "string"
          ? row.allowed_emails_json
          : "[]"
      )
    }));
    return c.json({ items }, 200);
  });

  const PromoCreateSchema = z.strictObject({
    code: z.string().trim().toUpperCase().min(2).max(40).regex(/^[A-Z0-9_-]+$/),
    title: z.string().trim().min(2).max(120),
    discountKind: z.enum(["FLAT_PAISE", "PERCENT_BPS", "MAKING_CHARGE_PERCENT_BPS"]),
    discountValue: z.number().int().positive().max(10_000_000),
    minOrderPaise: z.number().int().min(0).default(0),
    maxDiscountPaise: z.number().int().positive().nullable().default(null),
    usageLimitTotal: z.number().int().positive().nullable().default(null),
    usageLimitPerCustomer: z.number().int().positive().nullable().default(null),
    startsAtMs: z.number().int().positive().optional(),
    endsAtMs: z.number().int().positive().nullable().default(null),
    isActive: z.boolean().default(true),
    visibility: z.enum(["PUBLIC", "PRIVATE"]).default("PUBLIC"),
    allowedEmails: z.array(z.string().trim().email().max(180)).max(200).default([])
  });

  app.post("/v1/admin/promotions", async (c) => {
    const staff = c.get("authStaff")!;
    const body = PromoCreateSchema.parse(await c.req.json());
    const nowMs = Date.now();
    const startsAtMs = body.startsAtMs ?? nowMs;
    const allowedEmails =
      body.visibility === "PRIVATE"
        ? normalizeAllowedEmails(body.allowedEmails)
        : [];
    assertPromotionRules({
      discountKind: body.discountKind,
      discountValue: body.discountValue,
      startsAtMs,
      endsAtMs: body.endsAtMs,
      visibility: body.visibility,
      allowedEmails
    });

    const id = `promo_${crypto.randomUUID().slice(0, 10)}`;
    try {
      await c.env.DB_CORE.prepare(
        `INSERT INTO promotions (
           id, code, title, discount_kind, discount_value, min_order_paise, max_discount_paise,
           usage_limit_total, usage_limit_per_customer, usage_count,
           visibility, allowed_emails_json,
           starts_at_ms, ends_at_ms, is_active, created_at_ms, updated_at_ms
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          body.code,
          body.title,
          body.discountKind,
          body.discountValue,
          body.minOrderPaise,
          body.maxDiscountPaise,
          body.usageLimitTotal,
          body.usageLimitPerCustomer,
          body.visibility,
          JSON.stringify(allowedEmails),
          startsAtMs,
          body.endsAtMs,
          body.isActive ? 1 : 0,
          nowMs,
          nowMs
        )
        .run();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (/UNIQUE constraint failed/i.test(msg)) {
        throw new AppError(
          409,
          "CONFLICT",
          `A coupon with code "${body.code}" already exists.`
        );
      }
      throw error;
    }

    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF",
      actorId: staff.staffId,
      action: "PROMOTION_CREATED",
      entityType: "promotions",
      entityId: id,
      after: { ...body, startsAtMs, allowedEmails },
      requestId: c.get("requestId"),
      nowMs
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
    title: z.string().trim().min(2).max(120).optional(),
    discountKind: z.enum(["FLAT_PAISE", "PERCENT_BPS", "MAKING_CHARGE_PERCENT_BPS"]).optional(),
    discountValue: z.number().int().positive().max(10_000_000).optional(),
    minOrderPaise: z.number().int().min(0).optional(),
    maxDiscountPaise: z.number().int().positive().nullable().optional(),
    usageLimitTotal: z.number().int().positive().nullable().optional(),
    usageLimitPerCustomer: z.number().int().positive().nullable().optional(),
    startsAtMs: z.number().int().positive().optional(),
    endsAtMs: z.number().int().positive().nullable().optional(),
    isActive: z.boolean().optional(),
    visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
    allowedEmails: z.array(z.string().trim().email().max(180)).max(200).optional()
  });

  app.patch("/v1/admin/promotions/:promotionId", async (c) => {
    const staff = c.get("authStaff")!;
    const promotionId = c.req.param("promotionId");
    const body = PromoPatchSchema.parse(await c.req.json());
    const cur = await c.env.DB_CORE.prepare(
      `SELECT * FROM promotions WHERE id = ? LIMIT 1`
    )
      .bind(promotionId)
      .first<Record<string, unknown>>();
    if (!cur) throw new AppError(404, "NOT_FOUND", "Promotion not found");

    const nextKind = (body.discountKind ?? cur.discount_kind) as
      | "FLAT_PAISE"
      | "PERCENT_BPS"
      | "MAKING_CHARGE_PERCENT_BPS";
    const nextValue = Number(body.discountValue ?? cur.discount_value);
    const nextStartsAtMs = Number(body.startsAtMs ?? cur.starts_at_ms);
    const nextEndsAtMs =
      body.endsAtMs !== undefined
        ? body.endsAtMs
        : (cur.ends_at_ms as number | null);
    const nextVisibility = (body.visibility ?? cur.visibility ?? "PUBLIC") as
      | "PUBLIC"
      | "PRIVATE";
    const currentAllowed = parseAllowedEmails(
      typeof cur.allowed_emails_json === "string"
        ? cur.allowed_emails_json
        : "[]"
    );
    const nextAllowedEmails =
      nextVisibility === "PRIVATE"
        ? normalizeAllowedEmails(body.allowedEmails ?? currentAllowed)
        : [];

    assertPromotionRules({
      discountKind: nextKind,
      discountValue: nextValue,
      startsAtMs: nextStartsAtMs,
      endsAtMs: nextEndsAtMs,
      visibility: nextVisibility,
      allowedEmails: nextAllowedEmails
    });

    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `UPDATE promotions
       SET title=?, discount_kind=?, discount_value=?, min_order_paise=?, max_discount_paise=?,
           usage_limit_total=?, usage_limit_per_customer=?,
           visibility=?, allowed_emails_json=?,
           starts_at_ms=?, ends_at_ms=?, is_active=?, updated_at_ms=?
       WHERE id=?`
    )
      .bind(
        body.title ?? cur.title,
        nextKind,
        nextValue,
        body.minOrderPaise ?? cur.min_order_paise,
        body.maxDiscountPaise !== undefined
          ? body.maxDiscountPaise
          : cur.max_discount_paise,
        body.usageLimitTotal !== undefined
          ? body.usageLimitTotal
          : cur.usage_limit_total,
        body.usageLimitPerCustomer !== undefined
          ? body.usageLimitPerCustomer
          : cur.usage_limit_per_customer,
        nextVisibility,
        JSON.stringify(nextAllowedEmails),
        nextStartsAtMs,
        nextEndsAtMs,
        body.isActive !== undefined ? (body.isActive ? 1 : 0) : cur.is_active,
        nowMs,
        promotionId
      )
      .run();

    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF",
      actorId: staff.staffId,
      action: "PROMOTION_UPDATED",
      entityType: "promotions",
      entityId: promotionId,
      before: cur,
      after: { ...body, allowedEmails: nextAllowedEmails },
      requestId: c.get("requestId"),
      nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      namespaces: ["promotions"],
      revalidate: { tags: ["promotions"], paths: ["/"] },
      nowMs
    });
    return c.json({ id: promotionId, updated: true }, 200);
  });

  app.delete("/v1/admin/promotions/:promotionId", async (c) => {
    const staff = c.get("authStaff")!;
    const promotionId = c.req.param("promotionId");
    const cur = await c.env.DB_CORE.prepare(
      `SELECT * FROM promotions WHERE id = ? LIMIT 1`
    )
      .bind(promotionId)
      .first<Record<string, unknown>>();
    if (!cur) throw new AppError(404, "NOT_FOUND", "Promotion not found");
    if (Number(cur.usage_count ?? 0) > 0) {
      throw new AppError(
        409,
        "CONFLICT",
        "Coupon has already been used on orders; pause it instead of deleting."
      );
    }

    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(`DELETE FROM promotions WHERE id = ?`)
      .bind(promotionId)
      .run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF",
      actorId: staff.staffId,
      action: "PROMOTION_DELETED",
      entityType: "promotions",
      entityId: promotionId,
      before: cur,
      requestId: c.get("requestId"),
      nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      namespaces: ["promotions"],
      revalidate: { tags: ["promotions"], paths: ["/"] },
      nowMs
    });
    return c.json({ id: promotionId, deleted: true }, 200);
  });
}
