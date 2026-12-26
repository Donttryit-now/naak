import {
  createExecutionContext,
  waitOnExecutionContext
} from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import {
  CurrentMetalRateResponseSchema,
  ShippingServiceabilityResponseSchema,
  StaffAuthSessionResponseSchema
} from "@silver/api-contracts";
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

async function loginStaffToken(email: string, password: string): Promise<string> {
  const res = await callWorker("/v1/auth/staff/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  expect(res.status).toBe(200);
  return StaffAuthSessionResponseSchema.parse(await res.json()).accessToken;
}

describe("Admin Silver Rates, Manual IBJA Lock, Live COD Cap & Anomaly Resolution", () => {
  beforeAll(async () => {
    await applyDeterministicSeeds(testEnv);
  });

  it("serves live uncached /v1/admin/pricing/overview and blocks CASHIER with 403", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );
    const cashierToken = await loginStaffToken(
      "cashier.blr@silverstore.in",
      "CashierSilver#2026!"
    );

    const forbidden = await callWorker("/v1/admin/pricing/overview", {
      headers: { Authorization: `Bearer ${cashierToken}` }
    });
    expect(forbidden.status).toBe(403);

    const res = await callWorker("/v1/admin/pricing/overview", {
      headers: { Authorization: `Bearer ${ownerToken}` }
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");

    const data = (await res.json()) as {
      currentRate: { silver999PerGramPaise: number } | null;
      config: { max_cod_order_paise: number } | null;
      taxSchedules: unknown[];
      snapshots: unknown[];
      feedStatus: { secondaryEnabled: boolean };
      isOwner: boolean;
    };
    expect(data.isOwner).toBe(true);
    expect(data.currentRate).not.toBeNull();
    expect(data.currentRate!.silver999PerGramPaise).toBeGreaterThan(0);
    expect(data.config).not.toBeNull();
    expect(data.taxSchedules.length).toBeGreaterThan(0);
    expect(data.snapshots.length).toBeGreaterThan(0);
    expect(data.feedStatus.secondaryEnabled).toBe(true);
  });

  it("locks a manual IBJA rate, reflects live on storefront/overview, and releases lock without expiring quotes", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerToken}`
    };

    const lockRes = await callWorker("/v1/admin/pricing/rates/ibja-lock", {
      method: "POST",
      headers,
      body: JSON.stringify({
        silver999PaisePerGram: 14500,
        ttlMinutes: 240
      })
    });
    expect(lockRes.status).toBe(201);

    const overviewLockedRes = await callWorker("/v1/admin/pricing/overview", {
      headers
    });
    expect(overviewLockedRes.status).toBe(200);
    const overviewLocked = (await overviewLockedRes.json()) as {
      currentRate: {
        source: string;
        silver999PerGramPaise: number;
        silver925PerGramPaise: number;
        isManualLock: boolean;
        isFresh: boolean;
      };
    };
    expect(overviewLocked.currentRate.source).toBe("ADMIN_IBJA_LOCK");
    expect(overviewLocked.currentRate.silver999PerGramPaise).toBe(14500);
    expect(overviewLocked.currentRate.isManualLock).toBe(true);
    expect(overviewLocked.currentRate.isFresh).toBe(true);

    const publicRateRes = await callWorker("/v1/pricing/rates/current");
    expect(publicRateRes.status).toBe(200);
    const publicRate = CurrentMetalRateResponseSchema.parse(await publicRateRes.json());
    expect(publicRate.silver999PerGram.amountMinor).toBe(14500);

    // Release manual lock -> keeps isFresh=true so checkout quotes never break
    const releaseRes = await callWorker("/v1/admin/pricing/rates/release-lock", {
      method: "POST",
      headers
    });
    expect(releaseRes.status).toBe(200);
    const releasedBody = (await releaseRes.json()) as {
      released: boolean;
      releasedSnapshotId: string | null;
    };
    expect(releasedBody.released).toBe(true);
    expect(releasedBody.releasedSnapshotId).toBeTruthy();

    const afterReleaseRes = await callWorker("/v1/admin/pricing/overview", {
      headers
    });
    const afterRelease = (await afterReleaseRes.json()) as {
      currentRate: { isManualLock: boolean; isFresh: boolean };
    };
    expect(afterRelease.currentRate.isManualLock).toBe(false);
    expect(afterRelease.currentRate.isFresh).toBe(true);
  });

  it("enforces compliance_config.max_cod_order_paise live in shipping serviceability and dashboard overview", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerToken}`
    };

    try {
      const raiseRes = await callWorker("/v1/admin/pricing/compliance", {
        method: "PATCH",
        headers,
        body: JSON.stringify({ maxCodOrderPaise: 5_000_000 })
      });
      expect(raiseRes.status).toBe(200);

      const shipRes = await callWorker(
        "/v1/shipping/serviceability?pincode=560001&cartValueMinor=3400000"
      );
      expect(shipRes.status).toBe(200);
      const ship = ShippingServiceabilityResponseSchema.parse(await shipRes.json());
      expect(ship.codAvailable).toBe(true);
      expect(ship.maxCodOrder.amountMinor).toBe(5_000_000);

      const dashRes = await callWorker("/v1/admin/dashboard/overview", {
        headers
      });
      expect(dashRes.status).toBe(200);
      const dash = (await dashRes.json()) as {
        paymentGateway: { maxCodOrderPaise: number };
      };
      expect(dash.paymentGateway.maxCodOrderPaise).toBe(5_000_000);
    } finally {
      const restoreRes = await callWorker("/v1/admin/pricing/compliance", {
        method: "PATCH",
        headers,
        body: JSON.stringify({ maxCodOrderPaise: 250_000 })
      });
      expect(restoreRes.status).toBe(200);
    }
  });

  it("resolves quarantined rate anomalies and records audit log", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerToken}`
    };

    const anomId = `anom_test_${crypto.randomUUID().slice(0, 8)}`;
    await testEnv.DB_OPS_AUDIT.prepare(
      `INSERT INTO rate_feed_anomalies (
         id, feed_source, anomaly_kind, observed_999_paise_per_gram,
         reference_999_paise_per_gram, deviation_bps, details_json,
         quarantined_for_admin, created_at_ms
       ) VALUES (?, 'SECONDARY_SPOT', 'MAX_STEP_EXCEEDED', 16500, 14500, 1379, '{}', 1, ?)`
    )
      .bind(anomId, Date.now())
      .run();

    const resolveRes = await callWorker(
      `/v1/admin/pricing/anomalies/${anomId}/resolve`,
      { method: "POST", headers }
    );
    expect(resolveRes.status).toBe(200);
    const resolveBody = (await resolveRes.json()) as { id: string; resolved: boolean };
    expect(resolveBody.id).toBe(anomId);
    expect(resolveBody.resolved).toBe(true);

    const row = await testEnv.DB_OPS_AUDIT.prepare(
      `SELECT resolved_by_staff_id FROM rate_feed_anomalies WHERE id = ? LIMIT 1`
    )
      .bind(anomId)
      .first<{ resolved_by_staff_id: string | null }>();
    expect(row?.resolved_by_staff_id).toBeTruthy();

    const audit = await testEnv.DB_OPS_AUDIT.prepare(
      `SELECT action FROM audit_logs WHERE entity_type = 'rate_feed_anomalies' AND entity_id = ? LIMIT 1`
    )
      .bind(anomId)
      .first<{ action: string }>();
    expect(audit?.action).toBe("RATE_ANOMALY_RESOLVED");
  });
});
