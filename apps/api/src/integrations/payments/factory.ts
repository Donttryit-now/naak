import type { WorkerBindings } from "../../bindings";
import { CashfreeAdapter } from "./cashfree.adapter";
import type { PaymentGatewayPort } from "./port";
import { RazorpayAdapter } from "./razorpay.adapter";

export type PaymentGatewayProvider = "RAZORPAY" | "CASHFREE";

export interface ResolvedPaymentGateway {
  readonly provider: PaymentGatewayProvider;
  readonly adapter: PaymentGatewayPort;
  readonly razorpayKeyId: string | null;
}

/**
 * Selects the active payment gateway. Defaults to Razorpay when PAYMENT_GATEWAY="razorpay"
 * or RAZORPAY_KEY_ID is configured; falls back to Cashfree for legacy test fixtures.
 */
export function resolvePaymentGateway(
  env: WorkerBindings
): ResolvedPaymentGateway {
  const configured = env.PAYMENT_GATEWAY?.toLowerCase();
  const useRazorpay =
    configured === "razorpay" ||
    (configured !== "cashfree" && Boolean(env.RAZORPAY_KEY_ID?.trim()));

  if (useRazorpay) {
    return {
      provider: "RAZORPAY",
      adapter: new RazorpayAdapter(env),
      razorpayKeyId: env.RAZORPAY_KEY_ID?.trim() || null
    };
  }

  return {
    provider: "CASHFREE",
    adapter: new CashfreeAdapter(env),
    razorpayKeyId: null
  };
}

/**
 * Routes status checks & refunds by gateway order ID prefix so historical Cashfree
 * orders (`cf_...`) and new Razorpay orders (`order_...`) both reconcile cleanly.
 */
export function resolvePaymentGatewayForOrderId(
  env: WorkerBindings,
  gatewayOrderId: string
): PaymentGatewayPort {
  if (gatewayOrderId.startsWith("order_")) {
    return new RazorpayAdapter(env);
  }
  if (gatewayOrderId.startsWith("cf_")) {
    return new CashfreeAdapter(env);
  }
  return resolvePaymentGateway(env).adapter;
}

