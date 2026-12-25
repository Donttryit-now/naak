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
    if (body.newPassword === body.currentPassword) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "New password must be different from your current password"
      );
    }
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
    const revokeRes = await c.env.DB_CORE.prepare(
      `UPDATE auth_refresh_sessions
       SET is_revoked = 1, revoked_reason = 'PASSWORD_CHANGED'
       WHERE actor_id = ? AND actor_type = 'STAFF' AND is_revoked = 0`
    ).bind(staff.staffId).run();
    const sessionsRevoked = Number(revokeRes.meta.changes ?? 0);
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: staff.staffId, action: "STAFF_PASSWORD_CHANGED",
      entityType: "staff_users", entityId: staff.staffId,
      after: { sessionsRevoked },
      requestId: c.get("requestId"), nowMs
    });
    return c.json({ changed: true, sessionsRevoked }, 200);
  });

  // Admin Staff Directory & RBAC Management
  app.use("/v1/admin/staff", requireStaff({ allowedRoles: ["OWNER", "ADMIN"] }));
  app.use("/v1/admin/staff/*", requireStaff({ allowedRoles: ["OWNER", "ADMIN"] }));

  const STAFF_ROLE_ENUM = z.enum([
    "OWNER",
    "ADMIN",
    "CATALOGUE_MANAGER",
    "STORE_MANAGER",
    "CASHIER",
    "DISPATCH_STAFF",
    "AUDITOR"
  ]);

  app.get("/v1/admin/staff", async (c) => {
    const actor = c.get("authStaff")!;
    const nowMs = Date.now();
    c.header("Cache-Control", "no-store");
    const [rows, sessionsRes] = await Promise.all([
      c.env.DB_CORE.prepare(
        `SELECT id, email, full_name, role, assigned_store_id, is_active,
                last_step_up_auth_ms, created_at_ms, updated_at_ms
         FROM staff_users ORDER BY created_at_ms ASC`
      ).all<{
        id: string;
        email: string;
        full_name: string;
        role: string;
        assigned_store_id: string | null;
        is_active: number;
        last_step_up_auth_ms: number | null;
        created_at_ms: number;
        updated_at_ms: number;
      }>(),
      c.env.DB_CORE.prepare(
        `SELECT actor_id, COUNT(*) AS cnt
         FROM auth_refresh_sessions
         WHERE actor_type = 'STAFF' AND is_revoked = 0 AND expires_at_ms > ?
         GROUP BY actor_id`
      ).bind(nowMs).all<{ actor_id: string; cnt: number }>()
    ]);
    const sessionCounts = new Map<string, number>();
    for (const s of sessionsRes.results) {
      sessionCounts.set(s.actor_id, Number(s.cnt ?? 0));
    }
    return c.json({
      items: rows.results.map((r) => ({
        id: r.id,
        email: r.email,
        fullName: r.full_name,
        role: r.role,
        assignedStoreId: r.assigned_store_id,
        isActive: r.is_active === 1,
        activeSessions: sessionCounts.get(r.id) ?? 0,
        lastStepUpAt:
          r.last_step_up_auth_ms !== null
            ? new Date(Number(r.last_step_up_auth_ms)).toISOString()
            : null,
        createdAt: new Date(Number(r.created_at_ms)).toISOString(),
        updatedAt: new Date(Number(r.updated_at_ms)).toISOString()
      })),
      canManageStaff: actor.role === "OWNER",
      currentStaffId: actor.staffId
    }, 200);
  });

  const StaffCreateSchema = z.strictObject({
    email: z.string().email().max(160),
    fullName: z.string().trim().min(2).max(120),
    role: STAFF_ROLE_ENUM,
    password: z.string().min(10).max(128),
    assignedStoreId: z.string().min(1).max(96).nullable().default(null)
  });

  app.post("/v1/admin/staff", async (c) => {
    const actor = c.get("authStaff")!;
    if (actor.role !== "OWNER") {
      throw new AppError(403, "FORBIDDEN", "Only OWNER can create staff accounts");
    }
    const body = StaffCreateSchema.parse(await c.req.json());
    const normalizedEmail = body.email.trim().toLowerCase();
    const existing = await c.env.DB_CORE.prepare(
      `SELECT id FROM staff_users WHERE LOWER(email) = ? LIMIT 1`
    ).bind(normalizedEmail).first<{ id: string }>();
    if (existing) {
      throw new AppError(
        409,
        "CONFLICT",
        "A staff account with this email already exists"
      );
    }
    if (body.assignedStoreId !== null) {
      const storeRow = await c.env.DB_CORE.prepare(
        `SELECT id FROM stores WHERE id = ? LIMIT 1`
      ).bind(body.assignedStoreId).first<{ id: string }>();
      if (!storeRow) {
        throw new AppError(
          422,
          "UNPROCESSABLE_ENTITY",
          "Assigned store does not exist"
        );
      }
    }
    const id = `staff_${crypto.randomUUID().slice(0, 10)}`;
    const hash = await hashPassword(body.password, 100_000);
    const nowMs = Date.now();
    const trimmedName = body.fullName.trim();
    await c.env.DB_CORE.prepare(
      `INSERT INTO staff_users (id, email, full_name, role, password_hash, assigned_store_id, is_active, created_at_ms, updated_at_ms)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).bind(id, normalizedEmail, trimmedName, body.role, hash, body.assignedStoreId, nowMs, nowMs).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: actor.staffId, action: "STAFF_CREATED",
      entityType: "staff_users", entityId: id,
      after: {
        email: normalizedEmail,
        fullName: trimmedName,
        role: body.role,
        assignedStoreId: body.assignedStoreId
      },
      requestId: c.get("requestId"), nowMs
    });
    return c.json({
      id,
      email: normalizedEmail,
      fullName: trimmedName,
      role: body.role,
      assignedStoreId: body.assignedStoreId,
      isActive: true,
      createdAt: new Date(nowMs).toISOString()
    }, 201);
  });

  const StaffPatchSchema = z.strictObject({
    fullName: z.string().trim().min(2).max(120).optional(),
    role: STAFF_ROLE_ENUM.optional(),
    isActive: z.boolean().optional(),
    assignedStoreId: z.string().min(1).max(96).nullable().optional(),
    newPassword: z.string().min(10).max(128).optional(),
    revokeSessions: z.boolean().optional()
  });

  app.patch("/v1/admin/staff/:staffId", async (c) => {
    const actor = c.get("authStaff")!;
    if (actor.role !== "OWNER") {
      throw new AppError(403, "FORBIDDEN", "Only OWNER can modify staff accounts");
    }
    const staffId = c.req.param("staffId");
    const body = StaffPatchSchema.parse(await c.req.json());
    if (
      body.fullName === undefined &&
      body.role === undefined &&
      body.isActive === undefined &&
      body.assignedStoreId === undefined &&
      body.newPassword === undefined &&
      body.revokeSessions === undefined
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "No changes provided");
    }
    if (staffId === actor.staffId && body.isActive === false) {
      throw new AppError(409, "CONFLICT", "You cannot deactivate your own account");
    }
    if (staffId === actor.staffId && body.role !== undefined && body.role !== "OWNER") {
      throw new AppError(409, "CONFLICT", "You cannot demote your own OWNER role");
    }
    if (body.assignedStoreId !== undefined && body.assignedStoreId !== null) {
      const storeRow = await c.env.DB_CORE.prepare(
        `SELECT id FROM stores WHERE id = ? LIMIT 1`
      ).bind(body.assignedStoreId).first<{ id: string }>();
      if (!storeRow) {
        throw new AppError(
          422,
          "UNPROCESSABLE_ENTITY",
          "Assigned store does not exist"
        );
      }
    }
    const cur = await c.env.DB_CORE.prepare(
      `SELECT id, full_name, role, is_active, assigned_store_id FROM staff_users WHERE id = ? LIMIT 1`
    ).bind(staffId).first<{
      id: string;
      full_name: string;
      role: string;
      is_active: number;
      assigned_store_id: string | null;
    }>();
    if (!cur) throw new AppError(404, "NOT_FOUND", "Staff member not found");

    const nowMs = Date.now();
    const nextFullName = body.fullName !== undefined ? body.fullName.trim() : cur.full_name;
    const nextRole = body.role ?? cur.role;
    const nextIsActive = body.isActive !== undefined ? (body.isActive ? 1 : 0) : cur.is_active;
    const nextStoreId =
      body.assignedStoreId !== undefined ? body.assignedStoreId : cur.assigned_store_id;

    if (body.newPassword !== undefined) {
      const nextHash = await hashPassword(body.newPassword, 100_000);
      await c.env.DB_CORE.prepare(
        `UPDATE staff_users
         SET full_name=?, role=?, is_active=?, assigned_store_id=?, password_hash=?, updated_at_ms=?
         WHERE id=?`
      ).bind(nextFullName, nextRole, nextIsActive, nextStoreId, nextHash, nowMs, staffId).run();
    } else {
      await c.env.DB_CORE.prepare(
        `UPDATE staff_users
         SET full_name=?, role=?, is_active=?, assigned_store_id=?, updated_at_ms=?
         WHERE id=?`
      ).bind(nextFullName, nextRole, nextIsActive, nextStoreId, nowMs, staffId).run();
    }

    let revokeReason: string | null = null;
    if (body.isActive === false) {
      revokeReason = "STAFF_DEACTIVATED";
    } else if (body.role !== undefined && body.role !== cur.role) {
      revokeReason = "ROLE_CHANGED";
    } else if (body.newPassword !== undefined) {
      revokeReason = "ADMIN_PASSWORD_RESET";
    } else if (body.revokeSessions === true) {
      revokeReason = "ADMIN_SESSION_REVOKE";
    }

    let sessionsRevoked = 0;
    if (revokeReason !== null) {
      const revRes = await c.env.DB_CORE.prepare(
        `UPDATE auth_refresh_sessions
         SET is_revoked = 1, revoked_reason = ?
         WHERE actor_id = ? AND actor_type = 'STAFF' AND is_revoked = 0`
      ).bind(revokeReason, staffId).run();
      sessionsRevoked = Number(revRes.meta.changes ?? 0);
    }

    const auditAfter: Record<string, unknown> = {
      ...(body.fullName !== undefined ? { fullName: nextFullName } : {}),
      ...(body.role !== undefined ? { role: nextRole } : {}),
      ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      ...(body.assignedStoreId !== undefined ? { assignedStoreId: nextStoreId } : {}),
      ...(body.newPassword !== undefined ? { passwordReset: true } : {}),
      ...(revokeReason !== null ? { revokeReason, sessionsRevoked } : {})
    };

    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF", actorId: actor.staffId, action: "STAFF_UPDATED",
      entityType: "staff_users", entityId: staffId, before: cur, after: auditAfter,
      requestId: c.get("requestId"), nowMs
    });
    return c.json({ id: staffId, updated: true, sessionsRevoked }, 200);
  });
}
