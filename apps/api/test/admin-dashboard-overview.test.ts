import {
  createExecutionContext,
  waitOnExecutionContext
} from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import {
  HealthResponseSchema,
  ShippingServiceabilityResponseSchema,
  StaffAuthSessionResponseSchema
} from "@silver/api-contracts";
import worker from "../src/index";
import type { AdminDashboardOverviewResponse } from "../src/modules/audit/overview.service";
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

describe("Admin Operations Overview & DB-backed real-time system flags", () => {
  beforeAll(async () => {
    await applyDeterministicSeeds(testEnv);
  });

  it("rejects unauthenticated requests to /v1/admin/dashboard/overview", async () => {
    const res = await callWorker("/v1/admin/dashboard/overview");
    expect(res.status).toBe(401);
  });

  it("returns accurate uncached D1 aggregates, payment gateway state, and verified audit chain", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );

    const res = await callWorker("/v1/admin/dashboard/overview", {
      headers: { Authorization: `Bearer ${ownerToken}` }
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");

    const data = (await res.json()) as AdminDashboardOverviewResponse;
    expect(data.systemFlags.canToggle).toBe(true);
    expect(data.catalogue.activeProducts).toBeGreaterThan(0);
    expect(data.catalogue.totalProducts).toBeGreaterThanOrEqual(
      data.catalogue.activeProducts
    );
    expect(data.metalRates).not.toBeNull();
    expect(data.metalRates?.silver925PerGramPaise).toBeGreaterThan(0);
    expect(data.metalRates?.silver999PerGramPaise).toBeGreaterThan(0);
    expect(data.inventory.activeStores).toBeGreaterThan(0);
    expect(data.orders.totalOrders).toBeGreaterThanOrEqual(0);
    expect(data.orders.paidRevenueTotalPaise).toBeGreaterThanOrEqual(0);
    expect(data.audit.valid).toBe(true);
    expect(data.audit.checkedCount).toBeGreaterThan(0);
    expect(data.audit.recent.length).toBeGreaterThan(0);
    expect(data.paymentGateway.maxCodOrderPaise).toBeGreaterThan(0);
  });

  it("enforces DB_OPS_AUDIT.system_flags updates immediately across overview, health, and shipping serviceability", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerToken}`
    };

    try {
      const pauseRes = await callWorker("/v1/admin/system/flags", {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          CHECKOUT_ENABLED: false,
          COD_GLOBAL_ENABLED: false
        })
      });
      expect(pauseRes.status).toBe(200);

      const overviewRes = await callWorker("/v1/admin/dashboard/overview", {
        headers
      });
      expect(overviewRes.status).toBe(200);
      const overview = (await overviewRes.json()) as AdminDashboardOverviewResponse;
      expect(overview.systemFlags.checkoutEnabled).toBe(false);
      expect(overview.systemFlags.codGlobalEnabled).toBe(false);

      const healthRes = await callWorker("/v1/health");
      expect(healthRes.status).toBe(200);
      const health = HealthResponseSchema.parse(await healthRes.json());
      expect(health.flags.checkoutEnabled).toBe(false);
      expect(health.flags.codGlobalEnabled).toBe(false);

      const shipRes = await callWorker(
        "/v1/shipping/serviceability?pincode=560001&cartValueMinor=100000"
      );
      expect(shipRes.status).toBe(200);
      const ship = ShippingServiceabilityResponseSchema.parse(
        await shipRes.json()
      );
      expect(ship.codAvailable).toBe(false);
      expect(ship.codBlockedReason).toBe("COD_GLOBALLY_DISABLED");
    } finally {
      const restoreRes = await callWorker("/v1/admin/system/flags", {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          CHECKOUT_ENABLED: true,
          COD_GLOBAL_ENABLED: true
        })
      });
      expect(restoreRes.status).toBe(200);
    }

    const restoredShipRes = await callWorker(
      "/v1/shipping/serviceability?pincode=560001&cartValueMinor=100000"
    );
    expect(restoredShipRes.status).toBe(200);
    const restoredShip = ShippingServiceabilityResponseSchema.parse(
      await restoredShipRes.json()
    );
    expect(restoredShip.codAvailable).toBe(true);
    expect(restoredShip.codBlockedReason).toBeNull();
  });
});
