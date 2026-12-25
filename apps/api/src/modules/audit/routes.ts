import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import {
  AuditChainVerifyResponseSchema,
  AuditLogPageResponseSchema,
  AuditLogQuerySchema
} from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { appendAuditLog } from "../../lib/audit-chain";
import { AppError } from "../../lib/errors";
import { errRes, jsonRes } from "../../lib/openapi-helpers";
import { loadEffectiveSystemFlags } from "../../lib/system-flags";
import { requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import { getAdminDashboardOverview } from "./overview.service";
import {
  getAdminAuditLogPage,
  listAdminSecurityEvents,
  runAdminAuditChainVerification
} from "./service";

export const listAdminAuditLogsRoute = createRoute({
  method: "get",
  path: "/v1/admin/audit/logs",
  tags: ["Audit Ledger"],
  summary: "List audit logs",
  request: { query: AuditLogQuerySchema },
  responses: {
    200: jsonRes(AuditLogPageResponseSchema),
    400: errRes(),
    401: errRes(),
    403: errRes()
  }
});

export const verifyAdminAuditChainRoute = createRoute({
  method: "get",
  path: "/v1/admin/audit/verify",
  tags: ["Audit Ledger"],
  summary: "Verify audit chain",
  responses: {
    200: jsonRes(AuditChainVerifyResponseSchema),
    401: errRes(),
    403: errRes()
  }
});

export function registerAuditRoutes(app: OpenAPIHono<AppEnv>): void {
  app.use(
    "/v1/admin/audit/*",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN", "AUDITOR"] })
  );

  app.openapi(listAdminAuditLogsRoute, async (c) => {
    const query = c.req.valid("query");
    c.header("Cache-Control", "no-store");
    const page = await getAdminAuditLogPage(c.env, query);
    return c.json(
      validateResponseContract(c, AuditLogPageResponseSchema, page),
      200
    );
  });

  app.openapi(verifyAdminAuditChainRoute, async (c) => {
    c.header("Cache-Control", "no-store");
    const report = await runAdminAuditChainVerification(c.env);
    return c.json(
      validateResponseContract(c, AuditChainVerifyResponseSchema, report),
      200
    );
  });

  const SeverityQuerySchema = z.enum(["WARN", "HIGH", "CRITICAL"]);
  app.get("/v1/admin/audit/security-events", async (c) => {
    c.header("Cache-Control", "no-store");
    const rawSeverity = c.req.query("severity")?.trim().toUpperCase();
    let severity: z.infer<typeof SeverityQuerySchema> | undefined;
    if (rawSeverity) {
      const parsed = SeverityQuerySchema.safeParse(rawSeverity);
      if (!parsed.success) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Invalid severity filter (expected WARN, HIGH, or CRITICAL)"
        );
      }
      severity = parsed.data;
    }
    const result = await listAdminSecurityEvents(c.env, severity);
    return c.json(result, 200);
  });

  // Real-time zero-cache Operations Overview aggregate
  app.use("/v1/admin/dashboard/overview", requireStaff());

  app.get("/v1/admin/dashboard/overview", async (c) => {
    const staff = c.get("authStaff")!;
    c.header("Cache-Control", "no-store");
    const overview = await getAdminDashboardOverview({
      env: c.env,
      staffRole: staff.role
    });
    return c.json(overview, 200);
  });

  // System Kill-Switches (DB_OPS_AUDIT.system_flags)
  // GET allows AUDITOR read-only visibility; PATCH strictly requires OWNER or ADMIN.
  app.get(
    "/v1/admin/system/flags",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN", "AUDITOR"] }),
    async (c) => {
      const staff = c.get("authStaff")!;
      c.header("Cache-Control", "no-store");
      const [rows, effective] = await Promise.all([
        c.env.DB_OPS_AUDIT.prepare(
          `SELECT flag_key, flag_value_json, updated_by_staff_id, updated_at_ms FROM system_flags`
        ).all<{ flag_key: string; flag_value_json: string; updated_by_staff_id: string; updated_at_ms: number }>(),
        loadEffectiveSystemFlags(c.env)
      ]);
      const flags: Record<string, unknown> = {
        CHECKOUT_ENABLED: effective.checkoutEnabled,
        COD_GLOBAL_ENABLED: effective.codGlobalEnabled,
        MAINTENANCE_MODE: effective.maintenanceMode,
        MAINTENANCE_BANNER: effective.maintenanceBanner
      };
      for (const r of rows.results) {
        try {
          flags[r.flag_key] = JSON.parse(r.flag_value_json);
        } catch {
          flags[r.flag_key] = r.flag_value_json;
        }
      }
      const canEdit = staff.role === "OWNER" || staff.role === "ADMIN";
      return c.json({ flags, effective, rows: rows.results, canEdit }, 200);
    }
  );

  const FlagsPatchSchema = z.strictObject({
    CHECKOUT_ENABLED: z.boolean().optional(),
    COD_GLOBAL_ENABLED: z.boolean().optional(),
    MAINTENANCE_MODE: z.boolean().optional(),
    MAINTENANCE_BANNER: z.string().max(240).nullable().optional()
  });

  app.patch(
    "/v1/admin/system/flags",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN"] }),
    async (c) => {
      const staff = c.get("authStaff")!;
      const body = FlagsPatchSchema.parse(await c.req.json());
      const nowMs = Date.now();
      const entries = Object.entries(body).filter(([, v]) => v !== undefined);
      if (entries.length === 0) {
        throw new AppError(400, "VALIDATION_ERROR", "No flags provided");
      }
      for (const [k, v] of entries) {
        await c.env.DB_OPS_AUDIT.prepare(
          `INSERT INTO system_flags (flag_key, flag_value_json, updated_by_staff_id, updated_at_ms)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(flag_key) DO UPDATE SET
             flag_value_json = excluded.flag_value_json,
             updated_by_staff_id = excluded.updated_by_staff_id,
             updated_at_ms = excluded.updated_at_ms`
        ).bind(k, JSON.stringify(v), staff.staffId, nowMs).run();
      }
      await appendAuditLog(c.env.DB_OPS_AUDIT, {
        actorType: "STAFF", actorId: staff.staffId, action: "SYSTEM_FLAGS_UPDATED",
        entityType: "system_flags", entityId: "global", after: body,
        requestId: c.get("requestId"), nowMs
      });
      const effective = await loadEffectiveSystemFlags(c.env);
      return c.json({ updated: true, effective }, 200);
    }
  );
}
