import {
  createExecutionContext,
  waitOnExecutionContext
} from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import {
  AuditLogPageResponseSchema,
  StaffAuthSessionResponseSchema
} from "@silver/api-contracts";
import worker from "../src/index";
import type { SecurityEventsListResponse } from "../src/modules/audit/service";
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

async function loginStaffToken(email: string, password: string): Promise<string> {
  const res = await callWorker("/v1/auth/staff/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  expect(res.status).toBe(200);
  return StaffAuthSessionResponseSchema.parse(await res.json()).accessToken;
}

describe("Admin Kill-Switches, WORM Audit Ledger Filters & Security Events", () => {
  beforeAll(async () => {
    await applyDeterministicSeeds(testEnv);
  });

  it("supports server-side filtering by entityType, actorType, action, entityId and disjoint keyset pagination", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerToken}`
    };

    // Create additional deterministic audit entries via system flag updates
    for (const banner of ["Notice A", "Notice B", "Notice C"]) {
      const r = await callWorker("/v1/admin/system/flags", {
        method: "PATCH",
        headers,
        body: JSON.stringify({ MAINTENANCE_BANNER: banner })
      });
      expect(r.status).toBe(200);
    }

    // Filtered keyset page 1
    const page1Res = await callWorker(
      "/v1/admin/audit/logs?limit=2&entityType=system_flags&actorType=STAFF&action=SYSTEM_FLAGS_UPDATED&entityId=global",
      { headers }
    );
    expect(page1Res.status).toBe(200);
    expect(page1Res.headers.get("Cache-Control")).toBe("no-store");
    const page1 = AuditLogPageResponseSchema.parse(await page1Res.json());
    expect(page1.items.length).toBe(2);
    expect(page1.hasMore).toBe(true);
    expect(page1.nextCursor).toBeTruthy();
    for (const item of page1.items) {
      expect(item.entityType).toBe("system_flags");
      expect(item.actorType).toBe("STAFF");
      expect(item.action).toBe("SYSTEM_FLAGS_UPDATED");
      expect(item.entityId).toBe("global");
    }

    // Filtered keyset page 2 — strictly lower seq, zero overlap
    const page2Res = await callWorker(
      `/v1/admin/audit/logs?limit=2&entityType=system_flags&actorType=STAFF&action=SYSTEM_FLAGS_UPDATED&entityId=global&cursor=${encodeURIComponent(page1.nextCursor!)}`,
      { headers }
    );
    expect(page2Res.status).toBe(200);
    const page2 = AuditLogPageResponseSchema.parse(await page2Res.json());
    expect(page2.items.length).toBeGreaterThanOrEqual(1);

    const p1Ids = new Set(page1.items.map((i) => i.id));
    const minP1Seq = Math.min(...page1.items.map((i) => i.seq));
    for (const item of page2.items) {
      expect(p1Ids.has(item.id)).toBe(false);
      expect(item.seq).toBeLessThan(minP1Seq);
      expect(item.action).toBe("SYSTEM_FLAGS_UPDATED");
    }

    // Restore banner to null cleanly
    await callWorker("/v1/admin/system/flags", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ MAINTENANCE_BANNER: null })
    });
  });

  it("enforces RBAC on /v1/admin/audit/security-events and /v1/admin/system/flags (AUDITOR read-only, CASHIER blocked)", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );

    const createAuditorRes = await callWorker("/v1/admin/staff", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ownerToken}`
      },
      body: JSON.stringify({
        email: "auditor.test@silverstore.in",
        fullName: "Test Auditor",
        role: "AUDITOR",
        password: "AuditorSilver#2026!"
      })
    });
    expect([200, 201, 409]).toContain(createAuditorRes.status);

    const auditorToken = await loginStaffToken(
      "auditor.test@silverstore.in",
      "AuditorSilver#2026!"
    );
    const cashierToken = await loginStaffToken(
      "cashier.blr@silverstore.in",
      "CashierSilver#2026!"
    );

    // OWNER and AUDITOR can read security events; CASHIER gets 403
    for (const token of [ownerToken, auditorToken]) {
      const res = await callWorker("/v1/admin/audit/security-events", {
        headers: { Authorization: `Bearer ${token}` }
      });
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      const data = (await res.json()) as SecurityEventsListResponse;
      expect(Array.isArray(data.items)).toBe(true);
      expect(typeof data.counts.total).toBe("number");
      expect(typeof data.counts.critical).toBe("number");
      expect(typeof data.counts.high).toBe("number");
      expect(typeof data.counts.warn).toBe("number");
    }

    const badSev = await callWorker(
      "/v1/admin/audit/security-events?severity=INVALID",
      { headers: { Authorization: `Bearer ${ownerToken}` } }
    );
    expect(badSev.status).toBe(400);

    const cashierSec = await callWorker("/v1/admin/audit/security-events", {
      headers: { Authorization: `Bearer ${cashierToken}` }
    });
    expect(cashierSec.status).toBe(403);

    // AUDITOR can GET system flags read-only (canEdit: false)
    const auditorGetFlags = await callWorker("/v1/admin/system/flags", {
      headers: { Authorization: `Bearer ${auditorToken}` }
    });
    expect(auditorGetFlags.status).toBe(200);
    const auditorBody = (await auditorGetFlags.json()) as {
      canEdit: boolean;
      effective: { checkoutEnabled: boolean };
    };
    expect(auditorBody.canEdit).toBe(false);
    expect(typeof auditorBody.effective.checkoutEnabled).toBe("boolean");

    // OWNER sees canEdit: true
    const ownerGetFlags = await callWorker("/v1/admin/system/flags", {
      headers: { Authorization: `Bearer ${ownerToken}` }
    });
    expect(ownerGetFlags.status).toBe(200);
    const ownerBody = (await ownerGetFlags.json()) as { canEdit: boolean };
    expect(ownerBody.canEdit).toBe(true);

    // AUDITOR cannot PATCH system flags (403)
    const auditorPatchFlags = await callWorker("/v1/admin/system/flags", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${auditorToken}`
      },
      body: JSON.stringify({ COD_GLOBAL_ENABLED: false })
    });
    expect(auditorPatchFlags.status).toBe(403);
  });
});
