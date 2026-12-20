import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  StaffAuthSessionResponseSchema,
  StaffLoginRequestSchema,
  StaffProfileSchema,
  StaffRefreshRequestSchema,
  StaffStepUpRequestSchema,
  StaffStepUpResponseSchema
} from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { createRequestCoreDb } from "../../db/core-client";
import { appendAuditLog } from "../../lib/audit-chain";
import { hashPassword, verifyPassword } from "../../lib/crypto-keyring";
import { AppError } from "../../lib/errors";
import { errRes, jsonBody, jsonRes } from "../../lib/openapi-helpers";
import { requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import {
  RateLimitLockedError,
  getStaffProfileById,
  loginStaff,
  logoutStaffSession,
  performStaffStepUp,
  refreshStaffSession
} from "./service";

const STAFF_REFRESH_COOKIE = "silver_staff_rt";

export const staffLoginRoute = createRoute({
  method: "post",
  path: "/v1/auth/staff/login",
  tags: ["Staff Auth"],
  summary: "Staff login",
  request: { body: jsonBody(StaffLoginRequestSchema) },
  responses: {
    200: jsonRes(StaffAuthSessionResponseSchema),
    400: errRes(),
    401: errRes(),
    429: errRes()
  }
});

export const staffRefreshRoute = createRoute({
  method: "post",
  path: "/v1/auth/staff/refresh",
  tags: ["Staff Auth"],
  summary: "Refresh staff session",
  request: {
    body: {
      required: false,
      content: { "application/json": { schema: StaffRefreshRequestSchema } }
    }
  },
  responses: {
    200: jsonRes(StaffAuthSessionResponseSchema),
    401: errRes()
  }
});

export const staffLogoutRoute = createRoute({
  method: "post",
  path: "/v1/auth/staff/logout",
  tags: ["Staff Auth"],
  summary: "Logout staff",
  responses: {
    200: jsonRes(z.strictObject({ loggedOut: z.literal(true) }))
  }
});

export const staffMeRoute = createRoute({
  method: "get",
  path: "/v1/auth/staff/me",
  tags: ["Staff Auth"],
  summary: "Get staff profile",
  responses: {
    200: jsonRes(StaffProfileSchema),
    401: errRes(),
    403: errRes()
  }
});

export const staffStepUpRoute = createRoute({
  method: "post",
  path: "/v1/auth/staff/step-up",
  tags: ["Staff Auth"],
  summary: "Verify staff step-up",
  request: { body: jsonBody(StaffStepUpRequestSchema) },
  responses: {
    200: jsonRes(StaffStepUpResponseSchema),
    401: errRes(),
    403: errRes()
  }
});

export function registerStaffRoutes(app: OpenAPIHono<AppEnv>): void {
  app.use("/v1/auth/staff/me", requireStaff());
  app.use("/v1/auth/staff/step-up", requireStaff());

  app.openapi(staffLoginRoute, async (c) => {
    const body = c.req.valid("json");
    const db = createRequestCoreDb(c);
    try {
      const session = await loginStaff({
        env: c.env,
        db,
        input: body,
        requestId: c.get("requestId"),
        rawIp: c.req.header("cf-connecting-ip") ?? null
      });

      setCookie(c, STAFF_REFRESH_COOKIE, session.refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "Lax",
        path: "/v1/auth",
        maxAge: 30 * 24 * 60 * 60
      });

      return c.json(
        validateResponseContract(c, StaffAuthSessionResponseSchema, session),
        200
      );
    } catch (err) {
      if (err instanceof RateLimitLockedError) {
        c.header("Retry-After", String(err.retryAfterSeconds));
      }
      throw err;
    }
  });

  app.openapi(staffRefreshRoute, async (c) => {
    const cookieToken = getCookie(c, STAFF_REFRESH_COOKIE);
    let bodyToken: string | undefined;
    try {
      const parsed = await c.req.json<{ refreshToken?: string }>();
      bodyToken = parsed?.refreshToken;
    } catch {
      bodyToken = undefined;
    }

    const rawToken = bodyToken?.trim() || cookieToken?.trim();
    if (!rawToken) {
      throw new AppError(401, "UNAUTHORIZED", "Missing refresh token");
    }

    const db = createRequestCoreDb(c);
    try {
      const session = await refreshStaffSession({
        env: c.env,
        db,
        rawRefreshToken: rawToken,
        requestId: c.get("requestId")
      });

      setCookie(c, STAFF_REFRESH_COOKIE, session.refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "Lax",
        path: "/v1/auth",
        maxAge: 30 * 24 * 60 * 60
      });

      return c.json(
        validateResponseContract(c, StaffAuthSessionResponseSchema, session),
        200
      );
    } catch (err) {
      if (err instanceof AppError && err.code === "SESSION_COMPROMISED") {
        deleteCookie(c, STAFF_REFRESH_COOKIE, { path: "/v1/auth" });
      }
      throw err;
    }
  });

  app.openapi(staffLogoutRoute, async (c) => {
    const cookieToken = getCookie(c, STAFF_REFRESH_COOKIE);
    await logoutStaffSession(c.env, cookieToken);
    deleteCookie(c, STAFF_REFRESH_COOKIE, { path: "/v1/auth" });
    return c.json({ loggedOut: true as const }, 200);
  });

  app.openapi(staffMeRoute, async (c) => {
    const authStaff = c.get("authStaff");
    if (!authStaff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const db = createRequestCoreDb(c);
    const profile = await getStaffProfileById(db, authStaff.staffId);
    return c.json(
      validateResponseContract(c, StaffProfileSchema, profile),
      200
    );
  });

  app.openapi(staffStepUpRoute, async (c) => {
    const authStaff = c.get("authStaff");
    if (!authStaff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const { password } = c.req.valid("json");
    const db = createRequestCoreDb(c);
    const res = await performStaffStepUp({
      env: c.env,
      db,
      staffId: authStaff.staffId,
      password,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, StaffStepUpResponseSchema, res),
      200
    );
  });

  // Self password change (any authenticated staff member)
  app.use("/v1/auth/staff/change-password", requireStaff());
  const ChangePwSchema = z.strictObject({
    currentPassword: z.string().min(8).max(128),
    newPassword: z.string().min(10).max(128)
  });

  app.post("/v1/auth/staff/change-password", async (c) => {
    const staff = c.get("authStaff")!;
    const body = ChangePwSchema.parse(await c.req.json());
    const row = await c.env.DB_CORE.prepare(
      `SELECT id, password_hash FROM staff_users WHERE id = ? LIMIT 1`
    ).bind(staff.staffId).first<{ id: string; password_hash: string }>();
    if (!row) throw new AppError(404, "NOT_FOUND", "Staff account not found");
    const ok = await verifyPassword(body.currentPassword, row.password_hash);
    if (!ok) throw new AppError(401, "UNAUTHORIZED", "Current password is incorrect");
    const nextHash = await hashPassword(body.newPassword, 100_000);
    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `UPDATE staff_users SET password_hash = ?, updated_at_ms = ? WHERE id = ?`
    ).bind(nextHash, nowMs, staff.staffId).run();
    await c.env.DB_CORE.prepare(
      `UPDATE auth_refresh_sessions SET revoked_at_ms = ? WHERE actor_id = ? AND actor_type = 'STAFF' AND revoked_at_ms IS NULL`
    ).bind(nowMs, staff.staffId).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "STAFF_PASSWORD_CHANGED",
      entityType: "staff_users", entityId: staff.staffId,
      requestId: c.get("requestId"), nowMs
    });
    return c.json({ changed: true }, 200);
  });

  // Admin Staff Directory & RBAC Management
  app.use("/v1/admin/staff", requireStaff({ allowedRoles: ["OWNER", "ADMIN"] }));
  app.use("/v1/admin/staff/*", requireStaff({ allowedRoles: ["OWNER", "ADMIN"] }));

  app.get("/v1/admin/staff", async (c) => {
    const rows = await c.env.DB_CORE.prepare(
      `SELECT id, email, full_name, role, assigned_store_id, is_active, created_at_ms, updated_at_ms
       FROM staff_users ORDER BY created_at_ms ASC`
    ).all<Record<string, unknown>>();
    return c.json({
      items: rows.results.map((r) => ({
        id: r.id,
        email: r.email,
        fullName: r.full_name,
        role: r.role,
        assignedStoreId: r.assigned_store_id,
        isActive: r.is_active === 1,
        createdAt: new Date(Number(r.created_at_ms)).toISOString()
      }))
    }, 200);
  });

  const StaffCreateSchema = z.strictObject({
    email: z.string().email().max(160),
    fullName: z.string().min(2).max(120),
    role: z.enum(["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER", "CASHIER", "DISPATCH_STAFF", "AUDITOR"]),
    password: z.string().min(10).max(128),
    assignedStoreId: z.string().nullable().default(null)
  });

  app.post("/v1/admin/staff", async (c) => {
    const actor = c.get("authStaff")!;
    if (actor.role !== "OWNER") throw new AppError(403, "FORBIDDEN", "Only OWNER can create staff accounts");
    const body = StaffCreateSchema.parse(await c.req.json());
    const id = `staff_${crypto.randomUUID().slice(0, 10)}`;
    const hash = await hashPassword(body.password, 100_000);
    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `INSERT INTO staff_users (id, email, full_name, role, password_hash, assigned_store_id, is_active, created_at_ms, updated_at_ms)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).bind(id, body.email.trim().toLowerCase(), body.fullName.trim(), body.role, hash, body.assignedStoreId, nowMs, nowMs).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: actor.staffId, action: "STAFF_CREATED",
      entityType: "staff_users", entityId: id,
      after: { email: body.email, role: body.role }, requestId: c.get("requestId"), nowMs
    });
    return c.json({ id, email: body.email.trim().toLowerCase(), role: body.role }, 201);
  });

  const StaffPatchSchema = z.strictObject({
    role: z.enum(["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER", "CASHIER", "DISPATCH_STAFF", "AUDITOR"]).optional(),
    isActive: z.boolean().optional(),
    assignedStoreId: z.string().nullable().optional()
  });

  app.patch("/v1/admin/staff/:staffId", async (c) => {
    const actor = c.get("authStaff")!;
    if (actor.role !== "OWNER") throw new AppError(403, "FORBIDDEN", "Only OWNER can modify staff accounts");
    const staffId = c.req.param("staffId");
    const body = StaffPatchSchema.parse(await c.req.json());
    if (staffId === actor.staffId && body.isActive === false) {
      throw new AppError(409, "CONFLICT", "You cannot deactivate your own account");
    }
    const cur = await c.env.DB_CORE.prepare(
      `SELECT id, role, is_active, assigned_store_id FROM staff_users WHERE id = ? LIMIT 1`
    ).bind(staffId).first<Record<string, unknown>>();
    if (!cur) throw new AppError(404, "NOT_FOUND", "Staff member not found");
    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `UPDATE staff_users SET role=?, is_active=?, assigned_store_id=?, updated_at_ms=? WHERE id=?`
    ).bind(
      body.role ?? cur.role,
      body.isActive !== undefined ? (body.isActive ? 1 : 0) : cur.is_active,
      body.assignedStoreId !== undefined ? body.assignedStoreId : cur.assigned_store_id,
      nowMs, staffId
    ).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: actor.staffId, action: "STAFF_UPDATED",
      entityType: "staff_users", entityId: staffId, before: cur, after: body,
      requestId: c.get("requestId"), nowMs
    });
    return c.json({ id: staffId, updated: true }, 200);
  });
}
