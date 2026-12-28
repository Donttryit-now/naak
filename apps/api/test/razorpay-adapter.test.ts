import { afterEach, describe, expect, it } from "vitest";
import {
  RazorpayAdapter,
  setRazorpayFetchOverride
} from "../src/integrations/payments/razorpay.adapter";

const encoder = new TextEncoder();

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(message))
  );
  return [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
}

describe("RazorpayAdapter", () => {
  afterEach(() => {
    setRazorpayFetchOverride(null);
  });

  const env = {
    RAZORPAY_KEY_ID: "rzp_test_silver01",
    RAZORPAY_KEY_SECRET: "secret_test_key_123456",
    RAZORPAY_WEBHOOK_SECRET: "whsec_test_7890"
  };

  it("creates an order in integer paise using Basic auth", async () => {
    let seenAuth = "";
    let seenBody: Record<string, unknown> = {};

    setRazorpayFetchOverride(async (_url, init) => {
      const headers = new Headers(init?.headers);
      seenAuth = headers.get("authorization") ?? "";
      seenBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(
        JSON.stringify({ id: "order_RzP12345", amount: 319000, status: "created" }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });

    const adapter = new RazorpayAdapter(env);
    const res = await adapter.createOrder({
      cfOrderId: "rzp_chk_abc123",
      amountPaise: 319000,
      customerId: "cust_01",
      customerName: "Priya",
      customerPhone: "+919381427180",
      customerEmail: "priya@example.com",
      expiresAtMs: Date.now() + 18 * 60 * 1000,
      returnUrl: "https://shrigaajanmaasilver.com/checkout/confirmation",
      notifyUrl: "https://shrigaajanmaasilver.com/v1/payments/webhooks/razorpay"
    });

    expect(seenAuth).toBe(`Basic ${btoa("rzp_test_silver01:secret_test_key_123456")}`);
    expect(seenBody.amount).toBe(319000);
    expect(seenBody.currency).toBe("INR");
    expect(res.cfOrderId).toBe("order_RzP12345");
    expect(res.provider).toBe("RAZORPAY");
    expect(res.razorpayKeyId).toBe("rzp_test_silver01");
  });

  it("rejects order amounts below 100 paise and maps HTTP 401 auth errors", async () => {
    const adapter = new RazorpayAdapter(env);
    await expect(
      adapter.createOrder({
        cfOrderId: "rzp_chk_tiny",
        amountPaise: 99,
        customerId: "cust_01",
        customerName: "Priya",
        customerPhone: "+919381427180",
        customerEmail: "priya@example.com",
        expiresAtMs: Date.now() + 18 * 60 * 1000,
        returnUrl: "https://shrigaajanmaasilver.com/checkout/confirmation",
        notifyUrl: "https://shrigaajanmaasilver.com/v1/payments/webhooks/razorpay"
      })
    ).rejects.toThrow("Razorpay order amount must be at least 100 paise");

    setRazorpayFetchOverride(async () => new Response("{}", { status: 401 }));
    await expect(
      adapter.createOrder({
        cfOrderId: "rzp_chk_unauth",
        amountPaise: 100,
        customerId: "cust_01",
        customerName: "Priya",
        customerPhone: "+919381427180",
        customerEmail: "priya@example.com",
        expiresAtMs: Date.now() + 18 * 60 * 1000,
        returnUrl: "https://shrigaajanmaasilver.com/checkout/confirmation",
        notifyUrl: "https://shrigaajanmaasilver.com/v1/payments/webhooks/razorpay"
      })
    ).rejects.toThrow("Razorpay authentication failed");
  });

  it("verifies valid and rejects tampered Razorpay Checkout client signatures", async () => {
    const adapter = new RazorpayAdapter(env);
    const sig = await hmacSha256Hex(
      env.RAZORPAY_KEY_SECRET,
      "order_RzP12345|pay_RzP98765"
    );

    expect(
      await adapter.verifyClientSignature({
        razorpayOrderId: "order_RzP12345",
        razorpayPaymentId: "pay_RzP98765",
        razorpaySignature: sig
      })
    ).toBe(true);

    expect(
      await adapter.verifyClientSignature({
        razorpayOrderId: "order_RzP12345",
        razorpayPaymentId: "pay_TAMPERED",
        razorpaySignature: sig
      })
    ).toBe(false);
  });

  it("resolves order status and captured payment ID", async () => {
    setRazorpayFetchOverride(async (url) => {
      const target = String(url);
      if (target.endsWith("/orders/order_RzP12345")) {
        return new Response(
          JSON.stringify({ id: "order_RzP12345", amount: 525000, amount_paid: 525000, status: "paid" }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          items: [{ id: "pay_cap_01", amount: 525000, status: "captured" }]
        }),
        { status: 200 }
      );
    });

    const status = await new RazorpayAdapter(env).getOrderStatus("order_RzP12345");
    expect(status.orderStatus).toBe("PAID");
    expect(status.cfPaymentId).toBe("pay_cap_01");
    expect(status.paidAmountPaise).toBe(525000);
  });

  it("issues refund directly against gatewayPaymentId", async () => {
    let seenUrl = "";
    setRazorpayFetchOverride(async (url) => {
      seenUrl = String(url);
      return new Response(
        JSON.stringify({ id: "rfnd_01", status: "processed" }),
        { status: 200 }
      );
    });

    const res = await new RazorpayAdapter(env).createRefund({
      cfOrderId: "order_RzP12345",
      gatewayPaymentId: "pay_cap_01",
      refundId: "ref_internal_01",
      refundAmountPaise: 525000,
      refundNote: "Customer return QC approved"
    });
    expect(seenUrl).toContain("/payments/pay_cap_01/refund");
    expect(res.cfRefundId).toBe("rfnd_01");
    expect(res.refundStatus).toBe("SUCCESS");
  });

  it("verifies webhook HMAC for payment.captured, payment.failed, refund.processed and rejects bad sig", async () => {
    const adapter = new RazorpayAdapter(env);

    const capturedBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: { id: "pay_1", order_id: "order_1", amount: 249000, status: "captured" }
        }
      }
    });
    const capturedSig = await hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, capturedBody);
    const verified = await adapter.verifyWebhook({
      rawBody: capturedBody,
      timestampHeader: "evt_001",
      signatureHeader: capturedSig,
      nowMs: Date.now()
    });
    expect(verified.eventType).toBe("PAYMENT_SUCCESS_WEBHOOK");
    expect(verified.cfEventId).toBe("evt_001");
    expect(verified.cfOrderId).toBe("order_1");
    expect(verified.cfPaymentId).toBe("pay_1");
    expect(verified.paymentAmountPaise).toBe(249000);

    const failedBody = JSON.stringify({
      event: "payment.failed",
      payload: { payment: { entity: { id: "pay_2", order_id: "order_2", amount: 100000 } } }
    });
    const failedSig = await hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, failedBody);
    const failedRes = await adapter.verifyWebhook({
      rawBody: failedBody,
      timestampHeader: "evt_002",
      signatureHeader: failedSig,
      nowMs: Date.now()
    });
    expect(failedRes.eventType).toBe("PAYMENT_FAILED_WEBHOOK");

    const refundBody = JSON.stringify({
      event: "refund.processed",
      payload: {
        refund: {
          entity: {
            id: "rfnd_9",
            payment_id: "pay_1",
            amount: 249000,
            notes: { internal_refund_id: "ref_int_9" }
          }
        }
      }
    });
    const refundSig = await hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, refundBody);
    const refundRes = await adapter.verifyWebhook({
      rawBody: refundBody,
      timestampHeader: "evt_003",
      signatureHeader: refundSig,
      nowMs: Date.now()
    });
    expect(refundRes.eventType).toBe("REFUND_STATUS_WEBHOOK");
    expect(refundRes.refundStatus).toBe("SUCCESS");
    expect(refundRes.refundId).toBe("ref_int_9");

    await expect(
      adapter.verifyWebhook({
        rawBody: capturedBody,
        timestampHeader: "evt_bad",
        signatureHeader: "00".repeat(32),
        nowMs: Date.now()
      })
    ).rejects.toThrow("Invalid Razorpay webhook signature");
  });
});

