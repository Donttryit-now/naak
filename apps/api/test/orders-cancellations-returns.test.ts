import {
  createExecutionContext,
  waitOnExecutionContext
} from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { StaffAuthSessionResponseSchema } from "@silver/api-contracts";
import { loadKeyring, signJwt } from "../src/lib/crypto-keyring";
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

async function mintCustomerToken(customerId: string): Promise<string> {
  const keyring = await loadKeyring(testEnv.KEYRING_JSON);
  return signJwt(keyring, {
    sub: customerId,
    aud: "silver:customer",
    ttlSeconds: 3600
  });
}

describe("Customer Order Cancellation Requests & Return Approvals with Admin Messages", () => {
  beforeAll(async () => {
    await applyDeterministicSeeds(testEnv);
  });

  it("runs full cancellation request -> duplicate 409 -> admin approve -> inventory restore -> customer sees message", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );
    const ownerHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerToken}`
    };

    const nowMs = Date.now();
    const custId = `cust_cr_${crypto.randomUUID().slice(0, 8)}`;
    const orderId = `ord_cr_${crypto.randomUUID().slice(0, 8)}`;
    const lineId = `ol_cr_${crypto.randomUUID().slice(0, 8)}`;

    const store = await testEnv.DB_CORE.prepare(
      `SELECT id FROM stores LIMIT 1`
    ).first<{ id: string }>();
    const variant = await testEnv.DB_CORE.prepare(
      `SELECT pv.id, pv.product_id FROM product_variants pv LIMIT 1`
    ).first<{ id: string; product_id: string }>();
    const rate = await testEnv.DB_CORE.prepare(
      `SELECT id FROM metal_rate_snapshots LIMIT 1`
    ).first<{ id: string }>();

    await testEnv.DB_CORE.batch([
      testEnv.DB_CORE.prepare(
        `INSERT INTO customers (id, phone_hash, phone_enc, full_name_enc, is_active, created_at_ms, updated_at_ms)
         VALUES (?, ?, 'enc_p', 'enc_n', 1, ?, ?)`
      ).bind(custId, `ph_${custId}`, nowMs, nowMs),
      testEnv.DB_CORE.prepare(
        `INSERT INTO orders (
           id, order_number, channel, customer_id, store_id, rate_snapshot_id,
           gst_invoice_number, fiscal_year, seller_gstin, place_of_supply_state_code,
           is_inter_state, subtotal_paise, grand_total_paise, payment_status,
           fulfillment_status, archive_vault_r2_key, archive_sha256, adjustments_json,
           created_at_ms, updated_at_ms
         ) VALUES (?, ?, 'ONLINE', ?, ?, ?, ?, '2026-27', '29ABCDE1234F1Z5', '29', 0, 100000, 103000, 'PENDING', 'CONFIRMED', 'inv/test.json', 'sha256test', '[]', ?, ?)`
      ).bind(
        orderId,
        `ORD-${orderId}`,
        custId,
        store!.id,
        rate!.id,
        `INV-${orderId}`,
        nowMs,
        nowMs
      ),
      testEnv.DB_CORE.prepare(
        `INSERT INTO order_lines (
           id, order_id, product_id, variant_id, title_snapshot, hsn_code, purity,
           quantity, unit_gross_weight_mg, unit_less_weight_mg, unit_net_weight_mg,
           applied_rate_per_gram_paise, metal_base_paise, making_charge_paise,
           stone_charge_paise, allocated_discount_paise, taxable_amount_paise,
           applied_cgst_bps, applied_sgst_bps, applied_igst_bps, tax_amount_paise,
           line_total_paise, refunded_qty, created_at_ms
         ) VALUES (?, ?, ?, ?, 'Test Silver Item', '711311', '925', 1, 10000, 0, 10000, 9000, 90000, 10000, 0, 0, 100000, 150, 150, 0, 3000, 103000, 0, ?)`
      ).bind(lineId, orderId, variant!.product_id, variant!.id, nowMs)
    ]);

    const balBefore = await testEnv.DB_CORE.prepare(
      `SELECT available_qty FROM inventory_balances WHERE variant_id = ? AND store_id = ? LIMIT 1`
    )
      .bind(variant!.id, store!.id)
      .first<{ available_qty: number }>();

    const custToken = await mintCustomerToken(custId);
    const custHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${custToken}`
    };

    // 1. Customer submits cancellation request
    const reqRes = await callWorker(`/v1/orders/${orderId}/cancel-request`, {
      method: "POST",
      headers: custHeaders,
      body: JSON.stringify({ reason: "Ordered by mistake" })
    });
    expect(reqRes.status).toBe(201);
    const createdReq = (await reqRes.json()) as { id: string; status: string };
    expect(createdReq.status).toBe("PENDING");

    // 2. Duplicate pending cancellation request blocked with 409
    const dupRes = await callWorker(`/v1/orders/${orderId}/cancel-request`, {
      method: "POST",
      headers: custHeaders,
      body: JSON.stringify({ reason: "Duplicate try" })
    });
    expect(dupRes.status).toBe(409);

    // 3. Admin approves with message
    const approveMsg = "Approved! Order cancelled and stock restored.";
    const decideRes = await callWorker(
      `/v1/admin/orders/cancellation-requests/${createdReq.id}/decide`,
      {
        method: "POST",
        headers: ownerHeaders,
        body: JSON.stringify({
          decision: "APPROVE",
          adminMessage: approveMsg
        })
      }
    );
    expect(decideRes.status).toBe(200);

    // 4. Customer sees APPROVED status & admin message on lifecycle endpoint
    const lcRes = await callWorker(`/v1/orders/${orderId}/lifecycle`, {
      headers: { Authorization: `Bearer ${custToken}` }
    });
    expect(lcRes.status).toBe(200);
    const lc = (await lcRes.json()) as {
      fulfillmentStatus: string;
      cancellationRequests: Array<{ status: string; adminMessage: string | null }>;
    };
    expect(lc.fulfillmentStatus).toBe("CANCELLED");
    expect(lc.cancellationRequests[0]?.status).toBe("APPROVED");
    expect(lc.cancellationRequests[0]?.adminMessage).toBe(approveMsg);

    // 5. Inventory restored by +1
    const balAfter = await testEnv.DB_CORE.prepare(
      `SELECT available_qty FROM inventory_balances WHERE variant_id = ? AND store_id = ? LIMIT 1`
    )
      .bind(variant!.id, store!.id)
      .first<{ available_qty: number }>();
    expect(balAfter?.available_qty).toBe((balBefore?.available_qty ?? 0) + 1);
  });

  it("blocks cancel on DELIVERED order (409), runs return request -> admin approval with message -> quarantine -> QC with message", async () => {
    const ownerToken = await loginStaffToken(
      "owner@silverstore.in",
      "OwnerSilver#2026!"
    );
    const ownerHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerToken}`
    };

    const nowMs = Date.now();
    const custId = `cust_rt_${crypto.randomUUID().slice(0, 8)}`;
    const orderId = `ord_rt_${crypto.randomUUID().slice(0, 8)}`;
    const lineId = `ol_rt_${crypto.randomUUID().slice(0, 8)}`;

    const store = await testEnv.DB_CORE.prepare(`SELECT id FROM stores LIMIT 1`).first<{ id: string }>();
    const variant = await testEnv.DB_CORE.prepare(
      `SELECT pv.id, pv.product_id FROM product_variants pv LIMIT 1`
    ).first<{ id: string; product_id: string }>();
    const rate = await testEnv.DB_CORE.prepare(`SELECT id FROM metal_rate_snapshots LIMIT 1`).first<{ id: string }>();

    await testEnv.DB_CORE.batch([
      testEnv.DB_CORE.prepare(
        `INSERT INTO customers (id, phone_hash, phone_enc, full_name_enc, is_active, created_at_ms, updated_at_ms)
         VALUES (?, ?, 'enc_p', 'enc_n', 1, ?, ?)`
      ).bind(custId, `ph_${custId}`, nowMs, nowMs),
      testEnv.DB_CORE.prepare(
        `INSERT INTO orders (
           id, order_number, channel, customer_id, store_id, rate_snapshot_id,
           gst_invoice_number, fiscal_year, seller_gstin, place_of_supply_state_code,
           is_inter_state, subtotal_paise, grand_total_paise, payment_status,
           fulfillment_status, archive_vault_r2_key, archive_sha256, adjustments_json,
           created_at_ms, updated_at_ms
         ) VALUES (?, ?, 'ONLINE', ?, ?, ?, ?, '2026-27', '29ABCDE1234F1Z5', '29', 0, 100000, 103000, 'PAID', 'DELIVERED', 'inv/test-rt.json', 'sha256test', '[]', ?, ?)`
      ).bind(
        orderId,
        `ORD-${orderId}`,
        custId,
        store!.id,
        rate!.id,
        `INV-${orderId}`,
        nowMs,
        nowMs
      ),
      testEnv.DB_CORE.prepare(
        `INSERT INTO order_lines (
           id, order_id, product_id, variant_id, title_snapshot, hsn_code, purity,
           quantity, unit_gross_weight_mg, unit_less_weight_mg, unit_net_weight_mg,
           applied_rate_per_gram_paise, metal_base_paise, making_charge_paise,
           stone_charge_paise, allocated_discount_paise, taxable_amount_paise,
           applied_cgst_bps, applied_sgst_bps, applied_igst_bps, tax_amount_paise,
           line_total_paise, refunded_qty, created_at_ms
         ) VALUES (?, ?, ?, ?, 'Delivered Silver Ring', '711311', '925', 1, 5000, 0, 5000, 9000, 45000, 5000, 0, 0, 50000, 150, 150, 0, 1500, 51500, 0, ?)`
      ).bind(lineId, orderId, variant!.product_id, variant!.id, nowMs)
    ]);

    const custToken = await mintCustomerToken(custId);
    const custHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${custToken}`
    };

    // 1. Cancel on DELIVERED order rejected (409)
    const cancelDelivered = await callWorker(`/v1/orders/${orderId}/cancel-request`, {
      method: "POST",
      headers: custHeaders,
      body: JSON.stringify({ reason: "Want to cancel" })
    });
    expect(cancelDelivered.status).toBe(409);

    // 2. Customer submits return request with customerNote
    const retRes = await callWorker("/v1/returns", {
      method: "POST",
      headers: custHeaders,
      body: JSON.stringify({
        orderId,
        orderLineId: lineId,
        qty: 1,
        reasonCode: "Size or fit issue",
        customerNote: "Need a slightly larger ring size"
      })
    });
    expect(retRes.status).toBe(201);
    const ret = (await retRes.json()) as { id: string; quarantineStatus: string };
    expect(ret.quarantineStatus).toBe("REQUESTED");

    // 3. Admin approves return request with message
    const retApproveMsg = "Return approved! Insured pickup scheduled within 24 hours.";
    const approveRes = await callWorker(`/v1/admin/returns/${ret.id}/decide`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({
        decision: "APPROVE",
        adminMessage: retApproveMsg
      })
    });
    expect(approveRes.status).toBe(200);

    // 4. Customer sees approvalStatus=APPROVED + adminMessage on /lifecycle
    const lcRes = await callWorker(`/v1/orders/${orderId}/lifecycle`, {
      headers: { Authorization: `Bearer ${custToken}` }
    });
    expect(lcRes.status).toBe(200);
    const lc = (await lcRes.json()) as {
      returns: Array<{
        approvalStatus: string;
        quarantineStatus: string;
        adminMessage: string | null;
        customerNote: string | null;
      }>;
    };
    expect(lc.returns[0]?.approvalStatus).toBe("APPROVED");
    expect(lc.returns[0]?.quarantineStatus).toBe("IN_TRANSIT");
    expect(lc.returns[0]?.adminMessage).toBe(retApproveMsg);
    expect(lc.returns[0]?.customerNote).toBe("Need a slightly larger ring size");

    // 5. Quarantine intake + QC approval with message
    const proofKey = `returns/unbox-${ret.id}.jpg`;
    await testEnv.MEDIA_BUCKET.put(proofKey, "proof-bytes", {
      httpMetadata: { contentType: "image/jpeg" }
    });
    const qRes = await callWorker(`/v1/admin/returns/${ret.id}/receive-quarantine`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({
        unboxingMediaR2Key: proofKey,
        inspectedGrossWeightMg: 5000
      })
    });
    expect(qRes.status).toBe(200);

    const qcMsg = "Purity & weight verified. Restocked cleanly.";
    const qcRes = await callWorker(`/v1/admin/returns/${ret.id}/qc`, {
      method: "POST",
      headers: ownerHeaders,
      body: JSON.stringify({
        decision: "APPROVE_RESTOCK",
        inspectedGrossWeightMg: 5000,
        adminMessage: qcMsg
      })
    });
    expect(qcRes.status).toBe(200);

    const finalLc = (await (
      await callWorker(`/v1/orders/${orderId}/lifecycle`, {
        headers: { Authorization: `Bearer ${custToken}` }
      })
    ).json()) as {
      returns: Array<{ quarantineStatus: string; adminMessage: string | null }>;
    };
    expect(finalLc.returns[0]?.quarantineStatus).toBe("QC_APPROVED_RESTOCKED");
    expect(finalLc.returns[0]?.adminMessage).toBe(qcMsg);
  });
});
