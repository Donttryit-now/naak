import type { WorkerBindings } from "../../bindings";
import { AppError } from "../../lib/errors";
import { WebhookVerificationError } from "./cashfree.adapter";
import type {
  CashfreeWebhookEventKind,
  CreateGatewayOrderInput,
  CreateGatewayOrderResult,
  CreateGatewayRefundInput,
  CreateGatewayRefundResult,
  GatewayOrderStatusResult,
  PaymentGatewayPort,
  VerifiedCashfreeWebhook,
  VerifyWebhookInput
} from "./port";

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";
const GATEWAY_TIMEOUT_MS = 6000;
const encoder = new TextEncoder();

export type RazorpayFetchFn = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

let fetchOverride: RazorpayFetchFn | null = null;

/** Test-only hook for routing Razorpay HTTP calls to an in-memory simulator inside workerd. */
export function setRazorpayFetchOverride(fn: RazorpayFetchFn | null): void {
  fetchOverride = fn;
}

function hexToUint8Array(hex: string): Uint8Array<ArrayBuffer> | null {
  const normalized = hex.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(normalized) || normalized.length % 2 !== 0) {
    return null;
  }
  const len = normalized.length / 2;
  const buf = new ArrayBuffer(len);
  const out = new Uint8Array(buf);
  for (let i = 0; i < len; i++) {
    out[i] = Number.parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toArrayBufferUint8(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(bytes.byteLength);
  const out = new Uint8Array(buf);
  out.set(bytes);
  return out;
}

async function verifyHmacSha256Hex(
  secret: string,
  payload: string,
  signatureHex: string
): Promise<boolean> {
  const sigBytes = hexToUint8Array(signatureHex);
  if (!sigBytes) {
    return false;
  }
  const key = await crypto.subtle.importKey(
    "raw",
    toArrayBufferUint8(encoder.encode(secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  return crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes,
    toArrayBufferUint8(encoder.encode(payload))
  );
}

function normalizeRazorpayEvent(raw: string | undefined): CashfreeWebhookEventKind {
  if (raw === "payment.captured" || raw === "order.paid") {
    return "PAYMENT_SUCCESS_WEBHOOK";
  }
  if (raw === "payment.failed") {
    return "PAYMENT_FAILED_WEBHOOK";
  }
  if (raw === "refund.processed" || raw === "refund.failed") {
    return "REFUND_STATUS_WEBHOOK";
  }
  return "UNKNOWN";
}

interface RazorpayOrderResp {
  readonly id?: string;
  readonly amount?: number;
  readonly amount_paid?: number;
  readonly status?: string;
}

interface RazorpayPaymentItem {
  readonly id?: string;
  readonly order_id?: string;
  readonly amount?: number;
  readonly status?: string;
}

interface RazorpayPaymentsListResp {
  readonly items?: RazorpayPaymentItem[];
}

interface RazorpayRefundResp {
  readonly id?: string;
  readonly status?: string;
  readonly receipt?: string;
}

export class RazorpayAdapter implements PaymentGatewayPort {
  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret: string;
  private readonly httpFetch: RazorpayFetchFn;

  constructor(
    env: Pick<
      WorkerBindings,
      "RAZORPAY_KEY_ID" | "RAZORPAY_KEY_SECRET" | "RAZORPAY_WEBHOOK_SECRET"
    >
  ) {
    this.keyId = env.RAZORPAY_KEY_ID?.trim() ?? "";
    this.keySecret = env.RAZORPAY_KEY_SECRET?.trim() ?? "";
    this.webhookSecret = env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? "";
    this.httpFetch = fetchOverride ?? ((url, init) => fetch(url, init));
  }

  private authHeaders(): Record<string, string> {
    if (!this.keyId || !this.keySecret) {
      throw new Error("Razorpay API credentials are not configured");
    }
    const token = btoa(`${this.keyId}:${this.keySecret}`);
    return {
      "content-type": "application/json",
      authorization: `Basic ${token}`
    };
  }

  public async createOrder(
    input: CreateGatewayOrderInput
  ): Promise<CreateGatewayOrderResult> {
    if (!Number.isInteger(input.amountPaise) || input.amountPaise < 100) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Razorpay order amount must be at least 100 paise"
      );
    }

    const payload = {
      amount: input.amountPaise,
      currency: "INR",
      receipt: input.cfOrderId.slice(0, 40),
      notes: {
        session_ref: input.cfOrderId,
        customer_id: input.customerId,
        customer_name: input.customerName,
        customer_phone: input.customerPhone
      }
    };

    const res = await this.httpFetch(`${RAZORPAY_API_BASE}/orders`, {
      method: "POST",
      headers: this.authHeaders(),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS)
    });

    if (res.status === 401) {
      throw new AppError(
        401,
        "UNAUTHORIZED",
        "Razorpay authentication failed"
      );
    }

    if (!res.ok) {
      throw new Error(`Razorpay createOrder failed with HTTP ${String(res.status)}`);
    }

    const data = (await res.json()) as RazorpayOrderResp;
    if (!data.id) {
      throw new Error("Razorpay createOrder missing order id");
    }

    return {
      cfOrderId: data.id,
      paymentSessionId: data.id,
      orderStatus: "ACTIVE",
      provider: "RAZORPAY",
      razorpayKeyId: this.keyId
    };
  }

  public async getOrderStatus(
    gatewayOrderId: string
  ): Promise<GatewayOrderStatusResult> {
    const res = await this.httpFetch(
      `${RAZORPAY_API_BASE}/orders/${encodeURIComponent(gatewayOrderId)}`,
      {
        method: "GET",
        headers: this.authHeaders(),
        signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS)
      }
    );

    if (!res.ok) {
      throw new Error(
        `Razorpay getOrderStatus failed with HTTP ${String(res.status)}`
      );
    }

    const order = (await res.json()) as RazorpayOrderResp;
    const paymentsRes = await this.httpFetch(
      `${RAZORPAY_API_BASE}/orders/${encodeURIComponent(gatewayOrderId)}/payments`,
      {
        method: "GET",
        headers: this.authHeaders(),
        signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS)
      }
    );

    const payments = paymentsRes.ok
      ? ((await paymentsRes.json()) as RazorpayPaymentsListResp).items ?? []
      : [];
    const captured = payments.find((p) => p.status === "captured");

    if (order.status === "paid" || captured) {
      return {
        cfOrderId: gatewayOrderId,
        orderStatus: "PAID",
        cfPaymentId: captured?.id ?? null,
        paidAmountPaise:
          typeof captured?.amount === "number"
            ? captured.amount
            : typeof order.amount_paid === "number" && order.amount_paid > 0
              ? order.amount_paid
              : typeof order.amount === "number"
                ? order.amount
                : null
      };
    }

    return {
      cfOrderId: gatewayOrderId,
      orderStatus: "ACTIVE",
      cfPaymentId: null,
      paidAmountPaise: null
    };
  }

  public async createRefund(
    input: CreateGatewayRefundInput
  ): Promise<CreateGatewayRefundResult> {
    let paymentId = input.gatewayPaymentId?.trim() || null;

    if (!paymentId) {
      const paymentsRes = await this.httpFetch(
        `${RAZORPAY_API_BASE}/orders/${encodeURIComponent(input.cfOrderId)}/payments`,
        {
          method: "GET",
          headers: this.authHeaders(),
          signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS)
        }
      );
      if (!paymentsRes.ok) {
        throw new Error(
          `Razorpay lookup payments for refund failed with HTTP ${String(paymentsRes.status)}`
        );
      }
      const list = (await paymentsRes.json()) as RazorpayPaymentsListResp;
      paymentId =
        list.items?.find((p) => p.status === "captured")?.id ??
        list.items?.[0]?.id ??
        null;
    }

    if (!paymentId) {
      throw new Error(
        `No captured Razorpay payment found for order ${input.cfOrderId}`
      );
    }

    const res = await this.httpFetch(
      `${RAZORPAY_API_BASE}/payments/${encodeURIComponent(paymentId)}/refund`,
      {
        method: "POST",
        headers: this.authHeaders(),
        body: JSON.stringify({
          amount: input.refundAmountPaise,
          speed: "normal",
          receipt: input.refundId.slice(0, 40),
          notes: {
            internal_refund_id: input.refundId,
            reason: input.refundNote.slice(0, 200)
          }
        }),
        signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS)
      }
    );

    if (!res.ok) {
      throw new Error(`Razorpay createRefund failed with HTTP ${String(res.status)}`);
    }

    const data = (await res.json()) as RazorpayRefundResp;
    const rawStatus = (data.status ?? "pending").toLowerCase();
    const refundStatus =
      rawStatus === "processed"
        ? "SUCCESS"
        : rawStatus === "failed"
          ? "FAILED"
          : "PENDING";

    return {
      cfRefundId: data.id ?? input.refundId,
      refundId: input.refundId,
      refundStatus
    };
  }

  public async verifyClientSignature(args: {
    readonly razorpayOrderId: string;
    readonly razorpayPaymentId: string;
    readonly razorpaySignature: string;
  }): Promise<boolean> {
    if (!this.keySecret) {
      throw new AppError(
        503,
        "SERVICE_UNAVAILABLE",
        "Razorpay API secret is not configured"
      );
    }
    const payload = `${args.razorpayOrderId}|${args.razorpayPaymentId}`;
    return verifyHmacSha256Hex(
      this.keySecret,
      payload,
      args.razorpaySignature
    );
  }

  public async verifyWebhook(
    input: VerifyWebhookInput
  ): Promise<VerifiedCashfreeWebhook> {
    if (!this.webhookSecret) {
      throw new AppError(
        503,
        "SERVICE_UNAVAILABLE",
        "Razorpay webhook secret is not configured"
      );
    }

    if (!input.signatureHeader) {
      throw new WebhookVerificationError(
        "INVALID_SIGNATURE",
        401,
        "Missing Razorpay webhook HMAC signature"
      );
    }

    const valid = await verifyHmacSha256Hex(
      this.webhookSecret,
      input.rawBody,
      input.signatureHeader
    );
    if (!valid) {
      throw new WebhookVerificationError(
        "INVALID_SIGNATURE",
        401,
        "Invalid Razorpay webhook signature"
      );
    }

    let parsed: {
      event?: string;
      created_at?: number;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            status?: string;
          };
        };
        order?: {
          entity?: {
            id?: string;
            amount?: number;
            amount_paid?: number;
            status?: string;
          };
        };
        refund?: {
          entity?: {
            id?: string;
            payment_id?: string;
            amount?: number;
            status?: string;
            notes?: {
              internal_refund_id?: string;
            };
          };
        };
      };
    };

    try {
      parsed = JSON.parse(input.rawBody) as typeof parsed;
    } catch {
      throw new WebhookVerificationError(
        "MALFORMED",
        400,
        "Razorpay webhook body is not valid JSON"
      );
    }

    const eventType = normalizeRazorpayEvent(parsed.event);
    const paymentEntity = parsed.payload?.payment?.entity;
    const orderEntity = parsed.payload?.order?.entity;
    const refundEntity = parsed.payload?.refund?.entity;

    const gatewayOrderId =
      paymentEntity?.order_id ?? orderEntity?.id ?? "";
    const gatewayPaymentId =
      paymentEntity?.id ?? refundEntity?.payment_id ?? null;
    const internalRefundId = refundEntity?.notes?.internal_refund_id ?? null;
    const gatewayRefundId = refundEntity?.id ?? null;

    if (!gatewayOrderId && !internalRefundId && !gatewayRefundId) {
      throw new WebhookVerificationError(
        "MALFORMED",
        400,
        "Razorpay webhook missing order_id or refund entity"
      );
    }

    const eventIdHeader = input.timestampHeader?.trim();
    const cfEventId =
      eventIdHeader && eventIdHeader.length > 0
        ? eventIdHeader
        : `${gatewayOrderId || gatewayRefundId || "rzp"}:${gatewayPaymentId || gatewayRefundId || "na"}:${parsed.event ?? "UNKNOWN"}`;

    const amountPaise =
      typeof refundEntity?.amount === "number"
        ? refundEntity.amount
        : typeof paymentEntity?.amount === "number"
          ? paymentEntity.amount
          : typeof orderEntity?.amount_paid === "number" && orderEntity.amount_paid > 0
            ? orderEntity.amount_paid
            : typeof orderEntity?.amount === "number"
              ? orderEntity.amount
              : null;

    const refundStatus =
      parsed.event === "refund.processed"
        ? "SUCCESS"
        : parsed.event === "refund.failed"
          ? "FAILED"
          : null;

    return {
      cfEventId,
      eventType,
      cfOrderId: gatewayOrderId,
      cfPaymentId: gatewayPaymentId,
      paymentAmountPaise: amountPaise,
      refundId: internalRefundId,
      cfRefundId: gatewayRefundId,
      refundStatus
    };
  }
}

