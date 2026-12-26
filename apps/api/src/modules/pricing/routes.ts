import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import {
  AdminIbjaRateLockRequestSchema,
  AdminIbjaRateLockResponseSchema,
  CreateTaxScheduleRequestSchema,
  CurrentMetalRateResponseSchema,
  PricingQuoteRequestSchema,
  PricingQuoteResponseSchema,
  TaxScheduleDtoSchema
} from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { createRequestCoreDb } from "../../db/core-client";
import { appendAuditLog } from "../../lib/audit-chain";
import { purgeEdgeAndNotifyStorefront, resolveWithEdgeSwr } from "../../lib/edge-cache";
import { AppError } from "../../lib/errors";
import { errRes, jsonBody, jsonRes } from "../../lib/openapi-helpers";
import { requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import {
  createAdminTaxSchedule,
  publishAdminIbjaRateLock,
  releaseAdminManualRateLock
} from "./admin.service";
import { triggerAdminSpotSync } from "./rate-sync.service";
import { buildQuote, getCurrentRateForStorefront } from "./service";

export const currentMetalRateRoute = createRoute({
  method: "get",
  path: "/v1/pricing/rates/current",
  tags: ["Pricing"],
  summary: "Get silver rate",
  responses: {
    200: jsonRes(CurrentMetalRateResponseSchema),
    503: errRes()
  }
});

export const pricingQuoteRoute = createRoute({
  method: "post",
  path: "/v1/pricing/quote",
  tags: ["Pricing"],
  summary: "Compute quote",
  request: { body: jsonBody(PricingQuoteRequestSchema) },
  responses: {
    200: jsonRes(PricingQuoteResponseSchema),
    400: errRes(),
    409: errRes(),
    422: errRes(),
    503: errRes()
  }
});

export function registerPricingRoutes(app: OpenAPIHono<AppEnv>): void {
  app.openapi(currentMetalRateRoute, async (c) => {
    const data = await resolveWithEdgeSwr(
      c,
      { namespace: "rates", ttlSeconds: 30, swrSeconds: 120 },
      async () => {
        const db = createRequestCoreDb(c);
        const rate = await getCurrentRateForStorefront(db, Date.now());
        return validateResponseContract(c, CurrentMetalRateResponseSchema, rate);
      }
    );
    return c.json(data, 200);
  });

  app.openapi(pricingQuoteRoute, async (c) => {
    const body = c.req.valid("json");
    const quote = await buildQuote(c.env, body, Date.now());
    return c.json(
      validateResponseContract(c, PricingQuoteResponseSchema, quote),
      200
    );
  });

  // ---- GATE-06 Admin Pricing Rules & IBJA Rate Lock ----
  const adminIbjaLockRoute = createRoute({
    method: "post",
    path: "/v1/admin/pricing/rates/ibja-lock",
    tags: ["Admin Pricing"],
    summary: "Lock IBJA rate",
    request: { body: jsonBody(AdminIbjaRateLockRequestSchema) },
    responses: {
      201: jsonRes(AdminIbjaRateLockResponseSchema),
      400: errRes(),
      401: errRes(),
      403: errRes()
    }
  });

  const adminTaxScheduleRoute = createRoute({
    method: "post",
    path: "/v1/admin/pricing/tax-schedules",
    tags: ["Admin Pricing"],
    summary: "Create tax schedule",
    request: { body: jsonBody(CreateTaxScheduleRequestSchema) },
    responses: {
      201: jsonRes(TaxScheduleDtoSchema),
      400: errRes(),
      401: errRes(),
      403: errRes(),
      422: errRes()
    }
  });

  app.use(
    "/v1/admin/pricing/*",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN"] })
  );

  app.get("/v1/admin/pricing/overview", async (c) => {
    const staff = c.get("authStaff")!;
    const nowMs = Date.now();
    c.header("Cache-Control", "no-store");

    const parsedInterval = Number.parseInt(c.env.RATE_SYNC_MIN_INTERVAL_MS ?? "", 10);
    const minIntervalMs =
      Number.isSafeInteger(parsedInterval) && parsedInterval > 0
        ? parsedInterval
        : 8 * 60 * 60 * 1000;

    const [latestSnap, config, schedules, snaps, anomalies] = await Promise.all([
      c.env.DB_CORE.prepare(
        `SELECT id, source, spot_xag_inr_paise_per_troy_oz, applied_duty_bps, applied_spread_bps,
                silver_999_paise_per_gram, silver_990_paise_per_gram, silver_925_paise_per_gram,
                is_manual_lock, locked_by_staff_id, effective_from_ms, valid_until_ms, created_at_ms
         FROM metal_rate_snapshots
         ORDER BY effective_from_ms DESC, id DESC
         LIMIT 1`
      ).first<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT * FROM compliance_config WHERE id = 'india_default' LIMIT 1`
      ).first<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, hsn_code, supply_kind, cgst_bps, sgst_bps, igst_bps,
                effective_from_ms, effective_until_ms, description, created_at_ms
         FROM tax_rate_schedules
         ORDER BY hsn_code ASC, effective_from_ms DESC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, source, spot_xag_inr_paise_per_troy_oz, applied_duty_bps, applied_spread_bps,
                silver_999_paise_per_gram, silver_990_paise_per_gram, silver_925_paise_per_gram,
                is_manual_lock, locked_by_staff_id, effective_from_ms, valid_until_ms, created_at_ms
         FROM metal_rate_snapshots
         ORDER BY effective_from_ms DESC, id DESC
         LIMIT 25`
      ).all<Record<string, unknown>>(),
      c.env.DB_OPS_AUDIT.prepare(
        `SELECT id, feed_source, anomaly_kind, observed_999_paise_per_gram,
                reference_999_paise_per_gram, deviation_bps, details_json,
                quarantined_for_admin, resolved_by_staff_id, created_at_ms
         FROM rate_feed_anomalies
         ORDER BY created_at_ms DESC
         LIMIT 25`
      ).all<Record<string, unknown>>()
    ]);

    const currentRate = latestSnap
      ? {
          id: String(latestSnap.id),
          source: String(latestSnap.source),
          spotXagInrPaisePerTroyOz: Number(latestSnap.spot_xag_inr_paise_per_troy_oz ?? 0),
          appliedDutyBps: Number(latestSnap.applied_duty_bps ?? 0),
          appliedSpreadBps: Number(latestSnap.applied_spread_bps ?? 0),
          silver999PerGramPaise: Number(latestSnap.silver_999_paise_per_gram ?? 0),
          silver990PerGramPaise: Number(latestSnap.silver_990_paise_per_gram ?? 0),
          silver925PerGramPaise: Number(latestSnap.silver_925_paise_per_gram ?? 0),
          isManualLock: Number(latestSnap.is_manual_lock ?? 0) === 1,
          lockedByStaffId: (latestSnap.locked_by_staff_id as string | null) ?? null,
          isFresh:
            Number(latestSnap.effective_from_ms ?? 0) <= nowMs &&
            Number(latestSnap.valid_until_ms ?? 0) > nowMs,
          effectiveFrom: new Date(Number(latestSnap.effective_from_ms ?? nowMs)).toISOString(),
          validUntil: new Date(Number(latestSnap.valid_until_ms ?? nowMs)).toISOString(),
          createdAt: new Date(Number(latestSnap.created_at_ms ?? nowMs)).toISOString()
        }
      : null;

    return c.json(
      {
        generatedAt: new Date(nowMs).toISOString(),
        currentRate,
        config: config ?? null,
        taxSchedules: schedules.results,
        snapshots: snaps.results,
        anomalies: anomalies.results,
        feedStatus: {
          primaryConfigured: Boolean(c.env.METALPRICE_API_KEY?.trim()),
          secondaryEnabled: true,
          minIntervalMs
        },
        isOwner: staff.role === "OWNER"
      },
      200
    );
  });

  app.get("/v1/admin/pricing/compliance", async (c) => {
    c.header("Cache-Control", "no-store");
    const [config, schedules] = await Promise.all([
      c.env.DB_CORE.prepare(
        `SELECT * FROM compliance_config WHERE id = 'india_default' LIMIT 1`
      ).first<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, hsn_code, supply_kind, cgst_bps, sgst_bps, igst_bps,
                effective_from_ms, effective_until_ms, description
         FROM tax_rate_schedules ORDER BY hsn_code ASC, effective_from_ms DESC`
      ).all<Record<string, unknown>>()
    ]);
    return c.json({ config: config ?? null, taxSchedules: schedules.results }, 200);
  });

  const CompliancePatchSchema = z.strictObject({
    sellerLegalName: z.string().min(2).max(160).optional(),
    defaultSellerGstin: z.string().min(10).max(20).optional(),
    defaultSellerStateCode: z.string().regex(/^[0-9]{2}$/).optional(),
    indiaDutyBps: z.number().int().min(0).max(5000).optional(),
    localBullionSpreadBps: z.number().int().min(0).max(3000).optional(),
    minCostFloor999PaisePerGram: z.number().int().min(1000).max(5_000_000).optional(),
    maxStepChangeBps: z.number().int().min(50).max(5000).optional(),
    maxFeedDivergenceBps: z.number().int().min(50).max(5000).optional(),
    maxCodOrderPaise: z.number().int().min(0).max(50_000_000).optional(),
    panThresholdPaise: z.number().int().min(100_000).max(100_000_000).optional(),
    maxCashTenderPaise: z.number().int().min(100_000).max(100_000_000).optional(),
    hallmarkMandatoryWeightMg: z.number().int().min(0).max(500_000).optional()
  });

  app.patch("/v1/admin/pricing/compliance", async (c) => {
    const staff = c.get("authStaff")!;
    const body = CompliancePatchSchema.parse(await c.req.json());
    const cur = await c.env.DB_CORE.prepare(
      `SELECT * FROM compliance_config WHERE id = 'india_default' LIMIT 1`
    ).first<Record<string, unknown>>();
    if (!cur) throw new AppError(404, "NOT_FOUND", "Compliance config missing");
    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `UPDATE compliance_config SET
         seller_legal_name = ?, default_seller_gstin = ?, default_seller_state_code = ?,
         india_duty_bps = ?, local_bullion_spread_bps = ?, min_cost_floor_999_paise_per_gram = ?,
         max_step_change_bps = ?, max_feed_divergence_bps = ?, max_cod_order_paise = ?,
         pan_threshold_paise = ?, max_cash_tender_paise = ?, hallmark_mandatory_weight_mg = ?,
         updated_at_ms = ?
       WHERE id = 'india_default'`
    ).bind(
      body.sellerLegalName ?? cur.seller_legal_name,
      body.defaultSellerGstin ?? cur.default_seller_gstin,
      body.defaultSellerStateCode ?? cur.default_seller_state_code,
      body.indiaDutyBps ?? cur.india_duty_bps,
      body.localBullionSpreadBps ?? cur.local_bullion_spread_bps,
      body.minCostFloor999PaisePerGram ?? cur.min_cost_floor_999_paise_per_gram,
      body.maxStepChangeBps ?? cur.max_step_change_bps,
      body.maxFeedDivergenceBps ?? cur.max_feed_divergence_bps,
      body.maxCodOrderPaise ?? cur.max_cod_order_paise,
      body.panThresholdPaise ?? cur.pan_threshold_paise,
      body.maxCashTenderPaise ?? cur.max_cash_tender_paise,
      body.hallmarkMandatoryWeightMg ?? cur.hallmark_mandatory_weight_mg,
      nowMs
    ).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "COMPLIANCE_CONFIG_UPDATED",
      entityType: "compliance_config", entityId: "india_default",
      before: cur, after: body, requestId: c.get("requestId"), nowMs
    });
    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      namespaces: ["rates", "catalogue"],
      revalidate: { tags: ["pricing:metal-rate", "pricing:rates", "catalogue:products"], paths: ["/"] },
      nowMs
    });
    return c.json({ updated: true }, 200);
  });

  app.get("/v1/admin/pricing/rates/history", async (c) => {
    c.header("Cache-Control", "no-store");
    const [snaps, anomalies] = await Promise.all([
      c.env.DB_CORE.prepare(
        `SELECT id, source, silver_999_paise_per_gram, silver_990_paise_per_gram,
                silver_925_paise_per_gram, is_manual_lock, effective_from_ms, valid_until_ms, created_at_ms
         FROM metal_rate_snapshots ORDER BY created_at_ms DESC LIMIT 20`
      ).all<Record<string, unknown>>(),
      c.env.DB_OPS_AUDIT.prepare(
        `SELECT id, feed_source, anomaly_kind, observed_999_paise_per_gram,
                reference_999_paise_per_gram, deviation_bps, quarantined_for_admin, resolved_by_staff_id, created_at_ms
         FROM rate_feed_anomalies ORDER BY created_at_ms DESC LIMIT 20`
      ).all<Record<string, unknown>>()
    ]);
    return c.json({ snapshots: snaps.results, anomalies: anomalies.results }, 200);
  });

  const SyncNowBodySchema = z.strictObject({
    bypassStepGuard: z.boolean().default(false)
  });

  app.post("/v1/admin/pricing/rates/sync-now", async (c) => {
    const staff = c.get("authStaff")!;
    let parsed: z.infer<typeof SyncNowBodySchema> = { bypassStepGuard: false };
    try {
      const text = await c.req.text();
      if (text.trim().length > 0) {
        parsed = SyncNowBodySchema.parse(JSON.parse(text));
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        throw new AppError(400, "VALIDATION_ERROR", "Invalid sync-now payload");
      }
    }
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const result = await triggerAdminSpotSync({
      env: c.env,
      staff,
      bypassStepGuard: parsed.bypassStepGuard,
      requestId: c.get("requestId"),
      executionCtx: execCtx
    });
    return c.json(result, 200);
  });

  app.post("/v1/admin/pricing/rates/release-lock", async (c) => {
    const staff = c.get("authStaff")!;
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const result = await releaseAdminManualRateLock({
      env: c.env,
      db,
      staff,
      requestId: c.get("requestId"),
      executionCtx: execCtx
    });
    return c.json(result, 200);
  });

  app.post("/v1/admin/pricing/anomalies/:anomalyId/resolve", async (c) => {
    const staff = c.get("authStaff")!;
    const anomalyId = c.req.param("anomalyId");
    const existing = await c.env.DB_OPS_AUDIT.prepare(
      `SELECT id FROM rate_feed_anomalies WHERE id = ? LIMIT 1`
    )
      .bind(anomalyId)
      .first<{ id: string }>();
    if (!existing) {
      throw new AppError(404, "NOT_FOUND", "Rate anomaly not found");
    }
    const nowMs = Date.now();
    await c.env.DB_OPS_AUDIT.prepare(
      `UPDATE rate_feed_anomalies SET resolved_by_staff_id = ? WHERE id = ?`
    )
      .bind(staff.staffId, anomalyId)
      .run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF",
      actorId: staff.staffId,
      action: "RATE_ANOMALY_RESOLVED",
      entityType: "rate_feed_anomalies",
      entityId: anomalyId,
      after: { resolvedByStaffId: staff.staffId },
      requestId: c.get("requestId"),
      nowMs
    });
    return c.json({ id: anomalyId, resolved: true }, 200);
  });

  app.openapi(adminIbjaLockRoute, async (c) => {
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
    const locked = await publishAdminIbjaRateLock({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, AdminIbjaRateLockResponseSchema, locked),
      201
    );
  });

  app.openapi(adminTaxScheduleRoute, async (c) => {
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
    const created = await createAdminTaxSchedule({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, TaxScheduleDtoSchema, created),
      201
    );
  });
}
