import {
  createExecutionContext,
  waitOnExecutionContext
} from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { StaffAuthSessionResponseSchema } from "@silver/api-contracts";
import worker from "../src/index";
import type { TestEnvBindings } from "./apply-migrations";
import { applyDeterministicSeeds } from "./seed-helper";

const testEnv = env as unknown as TestEnvBindings;

async function callWorker(
  urlOrPath: string,
  init?: RequestInit
): Promise<Response> {
  const fullUrl = urlOrPath.startsWith("http")
    ? urlOrPath
    : `https://api.silverstore.in${urlOrPath}`;
  const ctx = createExecutionContext();
  const res = await worker.fetch(new Request(fullUrl, init), testEnv, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}

async function loginStaff(email: string, password: string) {
  const res = await callWorker("/v1/auth/staff/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  expect(res.status).toBe(200);
  return StaffAuthSessionResponseSchema.parse(await res.json());
}

describe("Admin Staff & Roles Management, Session Revocation & Change Password", () => {
  beforeAll(async () => {
    await applyDeterministicSeeds(testEnv);
  });

  it("handles duplicate email (409), invalid store (422), change-password revocation, updates & password reset without leaking secrets", async () => {
    const ownerSession = await loginStaff(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );
    const ownerHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerSession.accessToken}`
    };

    const email = "staff.ops.test@silverstore.in";
    const initialPassword = "InitialPassword#2026!";
    const changedPassword = "ChangedPassword#2026!";
    const resetPassword = "ResetPassword#2026!";

    // Fetch a real store id for assignment
    const storeRow = await testEnv.DB_CORE.prepare(
      `SELECT id FROM stores LIMIT 1`
    ).first<{ id: string }>();
    expect(storeRow?.id).toBeTruthy();

    // 1. Invalid assignedStoreId -> 422
    const badStoreRes = await callWorker("/v1/admin/staff", {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({
        email,
        fullName: "Ops Staff",
        role: "DISPATCH_STAFF",
        assignedStoreId: "store_does_not_exist",
        password: initialPassword
      })
    });
    expect(badStoreRes.status).toBe(422);

    // 2. Create test staff account -> 201
    const createRes = await callWorker("/v1/admin/staff", {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({
        email: email.toUpperCase(),
        fullName: "Ops Staff",
        role: "DISPATCH_STAFF",
        assignedStoreId: storeRow!.id,
        password: initialPassword
      })
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      id: string;
      email: string;
      role: string;
    };
    expect(created.email).toBe(email);

    // 3. Duplicate email -> 409 CONFLICT
    const dupRes = await callWorker("/v1/admin/staff", {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({
        email,
        fullName: "Dup Staff",
        role: "CASHIER",
        password: initialPassword
      })
    });
    expect(dupRes.status).toBe(409);

    // 4. Login as created staff -> creates active refresh session
    const staffSession = await loginStaff(email, initialPassword);
    expect(staffSession.refreshToken).toBeTruthy();

    // Directory shows activeSessions >= 1 and no-store cache header
    const listOwnerRes = await callWorker("/v1/admin/staff", {
      headers: ownerHeaders
    });
    expect(listOwnerRes.status).toBe(200);
    expect(listOwnerRes.headers.get("Cache-Control")).toBe("no-store");
    const listOwner = (await listOwnerRes.json()) as {
      canManageStaff: boolean;
      currentStaffId: string;
      items: Array<{ id: string; activeSessions: number }>;
    };
    expect(listOwner.canManageStaff).toBe(true);
    expect(listOwner.currentStaffId).toBe(ownerSession.staff.id);
    const foundStaff = listOwner.items.find((i) => i.id === created.id);
    expect(foundStaff?.activeSessions).toBeGreaterThanOrEqual(1);

    // 5. Self-password change succeeds (200), revokes refresh session, rejects same password (400)
    const samePwRes = await callWorker("/v1/auth/staff/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${staffSession.accessToken}`
      },
      body: JSON.stringify({
        currentPassword: initialPassword,
        newPassword: initialPassword
      })
    });
    expect(samePwRes.status).toBe(400);

    const changePwRes = await callWorker("/v1/auth/staff/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${staffSession.accessToken}`
      },
      body: JSON.stringify({
        currentPassword: initialPassword,
        newPassword: changedPassword
      })
    });
    expect(changePwRes.status).toBe(200);
    const changePwBody = (await changePwRes.json()) as {
      changed: boolean;
      sessionsRevoked: number;
    };
    expect(changePwBody.changed).toBe(true);
    expect(changePwBody.sessionsRevoked).toBeGreaterThanOrEqual(1);

    // Verify refresh session row really has is_revoked = 1 and revoked_reason = 'PASSWORD_CHANGED'
    const revokedRow = await testEnv.DB_CORE.prepare(
      `SELECT is_revoked, revoked_reason FROM auth_refresh_sessions WHERE actor_id = ? ORDER BY created_at_ms DESC LIMIT 1`
    )
      .bind(created.id)
      .first<{ is_revoked: number; revoked_reason: string | null }>();
    expect(revokedRow?.is_revoked).toBe(1);
    expect(revokedRow?.revoked_reason).toBe("PASSWORD_CHANGED");

    // Old password rejected, new password accepted
    const oldLoginRes = await callWorker("/v1/auth/staff/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: initialPassword })
    });
    expect(oldLoginRes.status).toBe(401);

    await loginStaff(email, changedPassword);

    // 6. OWNER updates fullName, role, assignedStoreId, and resets password -> revokes sessions
    const patchRes = await callWorker(`/v1/admin/staff/${created.id}`, {
      method: "PATCH",
      headers: ownerHeaders,
      body: JSON.stringify({
        fullName: "Ops Manager Updated",
        role: "ADMIN",
        assignedStoreId: null,
        newPassword: resetPassword
      })
    });
    expect(patchRes.status).toBe(200);
    const patchBody = (await patchRes.json()) as {
      updated: boolean;
      sessionsRevoked: number;
    };
    expect(patchBody.updated).toBe(true);
    expect(patchBody.sessionsRevoked).toBeGreaterThanOrEqual(1);

    // Verify audit log never leaked newPassword
    const auditRow = await testEnv.DB_OPS_AUDIT.prepare(
      `SELECT after_json FROM audit_logs WHERE entity_type = 'staff_users' AND entity_id = ? AND action = 'STAFF_UPDATED' ORDER BY seq DESC LIMIT 1`
    )
      .bind(created.id)
      .first<{ after_json: string }>();
    expect(auditRow?.after_json).toContain('"passwordReset":true');
    expect(auditRow?.after_json).not.toContain(resetPassword);

    // 7. Promoted ADMIN sees read-only directory (canManageStaff: false) and gets 403 on mutations
    const adminSession = await loginStaff(email, resetPassword);
    const adminHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminSession.accessToken}`
    };

    const adminListRes = await callWorker("/v1/admin/staff", {
      headers: adminHeaders
    });
    expect(adminListRes.status).toBe(200);
    const adminList = (await adminListRes.json()) as { canManageStaff: boolean };
    expect(adminList.canManageStaff).toBe(false);

    const adminCreateRes = await callWorker("/v1/admin/staff", {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({
        email: "nope@silverstore.in",
        fullName: "Should Fail",
        role: "CASHIER",
        password: initialPassword
      })
    });
    expect(adminCreateRes.status).toBe(403);

    const adminPatchRes = await callWorker(`/v1/admin/staff/${created.id}`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ isActive: false })
    });
    expect(adminPatchRes.status).toBe(403);

    // 8. OWNER self-deactivation and self-demotion blocked (409)
    const selfDisableRes = await callWorker(
      `/v1/admin/staff/${ownerSession.staff.id}`,
      {
        method: "PATCH",
        headers: ownerHeaders,
        body: JSON.stringify({ isActive: false })
      }
    );
    expect(selfDisableRes.status).toBe(409);

    const selfDemoteRes = await callWorker(
      `/v1/admin/staff/${ownerSession.staff.id}`,
      {
        method: "PATCH",
        headers: ownerHeaders,
        body: JSON.stringify({ role: "ADMIN" })
      }
    );
    expect(selfDemoteRes.status).toBe(409);
  });
});
