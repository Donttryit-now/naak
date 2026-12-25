"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  CheckoutEligiblePromotionItem,
  CheckoutSessionResponse,
  DeliveryOptionDto,
  ShippingServiceabilityResponse,
} from "@silver/api-contracts";
import { AuthModal } from "../../auth";
import styles from "./checkout-section.module.css";

function formatPromoReason(reason: string | undefined): string {
  switch (reason) {
    case "NOT_FOUND":
      return "Coupon code not found.";
    case "INACTIVE":
      return "This coupon is currently paused.";
    case "NOT_STARTED":
      return "This offer has not started yet.";
    case "EXPIRED":
      return "This coupon has expired.";
    case "USAGE_LIMIT_REACHED":
      return "This coupon has reached its usage limit.";
    case "MIN_ORDER_NOT_MET":
      return "Your cart does not meet the minimum order amount for this coupon.";
    case "NOT_ELIGIBLE":
      return "This exclusive coupon is not assigned to your email address.";
    case "PER_CUSTOMER_LIMIT_REACHED":
      return "You have already used this coupon the maximum number of times.";
    default:
      return "This coupon could not be applied to your order.";
  }
}

function formatOfferLabel(offer: CheckoutEligiblePromotionItem): string {
  const val =
    offer.discountKind === "FLAT_PAISE"
      ? `${formatInrPaise(offer.discountValue)} off`
      : offer.discountKind === "MAKING_CHARGE_PERCENT_BPS"
        ? `${(offer.discountValue / 100).toFixed(2).replace(/\.00$/, "")}% off making charges`
        : `${(offer.discountValue / 100).toFixed(2).replace(/\.00$/, "")}% off order`;
  const min =
    offer.minOrder.amountMinor > 0
      ? ` · Min order ${formatInrPaise(offer.minOrder.amountMinor)}`
      : "";
  const cap =
    offer.maxDiscount !== null
      ? ` · Max ${formatInrPaise(offer.maxDiscount.amountMinor)}`
      : "";
  return `${val}${min}${cap}`;
}

function formatInrPaise(amountMinor: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
    .format(amountMinor / 100)
    .replace(/\.00$/, "");
}

function sanitizePincodeInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 6);
}

function normalizePrefillPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const trimmed = phone.trim();
  if (!trimmed || trimmed.startsWith("email:")) return "";
  return trimmed;
}

type RazorpaySuccessResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayFailureResponse = {
  error?: { description?: string; reason?: string };
};

type RazorpayInstance = {
  open: () => void;
  on: (
    event: "payment.failed",
    handler: (resp: RazorpayFailureResponse) => void
  ) => void;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: "INR";
  name: string;
  description: string;
  order_id: string;
  prefill?: { name?: string; contact?: string };
  theme?: { color?: string };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: { ondismiss?: () => void };
};

type RazorpayConstructor = new (options: RazorpayOptions) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

let razorpaySdkPromise: Promise<RazorpayConstructor> | null = null;

function loadRazorpaySdk(): Promise<RazorpayConstructor> {
  if (typeof window !== "undefined" && window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }
  if (razorpaySdkPromise) {
    return razorpaySdkPromise;
  }
  razorpaySdkPromise = new Promise<RazorpayConstructor>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.Razorpay) resolve(window.Razorpay);
        else reject(new Error("Razorpay SDK failed to initialise."));
      });
      existing.addEventListener("error", () =>
        reject(new Error("Unable to load Razorpay payment SDK."))
      );
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else reject(new Error("Razorpay SDK failed to initialise."));
    };
    script.onerror = () => {
      razorpaySdkPromise = null;
      reject(new Error("Unable to load Razorpay payment SDK."));
    };
    document.head.appendChild(script);
  });
  return razorpaySdkPromise;
}

export function CheckoutSection() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [session, setSession] = useState<CheckoutSessionResponse | null>(null);
  const [serviceability, setServiceability] =
    useState<ShippingServiceabilityResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Address form state
  const [label, setLabel] = useState("Home");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [pincode, setPincode] = useState("560001");
  const [deliveryOption, setDeliveryOption] =
    useState<DeliveryOptionDto>("INSURED_STANDARD");
  const [couponCode, setCouponCode] = useState("");
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [availableOffers, setAvailableOffers] = useState<CheckoutEligiblePromotionItem[]>([]);
  const [kycPan, setKycPan] = useState("");

  async function loadAvailableOffers() {
    try {
      const res = await fetch("/api/storefront/promotions/available", {
        cache: "no-store",
      });
      if (!res.ok) {
        setAvailableOffers([]);
        return;
      }
      const data = (await res.json()) as {
        items?: CheckoutEligiblePromotionItem[];
      };
      setAvailableOffers(data.items ?? []);
    } catch {
      setAvailableOffers([]);
    }
  }

  async function initCheckout() {
    setLoading(true);
    setErrorMsg("");
    try {
      const authRes = await fetch("/api/storefront/auth/me", {
        cache: "no-store",
      });
      const authData = (await authRes.json()) as {
        authenticated?: boolean;
        customer?: { fullName?: string; phone?: string };
      };
      if (!authData.authenticated) {
        setAuthenticated(false);
        setLoading(false);
        return;
      }
      setAuthenticated(true);
      if (authData.customer?.fullName && !recipientName) {
        setRecipientName(authData.customer.fullName);
      }
      const prefillPhone = normalizePrefillPhone(authData.customer?.phone);
      if (prefillPhone && !recipientPhone) {
        setRecipientPhone(prefillPhone);
      }

      const sessRes = await fetch("/api/storefront/checkout/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const sessData = (await sessRes.json()) as CheckoutSessionResponse & {
        error?: { message?: string };
      };
      if (!sessRes.ok) {
        setErrorMsg(
          sessData.error?.message ?? "Your cart is empty or unavailable."
        );
        setSession(null);
        return;
      }
      setSession(sessData);
      setCouponCode(sessData.couponCode ?? "");
      if (sessData.deliveryOption) {
        setDeliveryOption(sessData.deliveryOption);
      }
      if (sessData.shippingAddress) {
        setLabel(sessData.shippingAddress.label);
        setRecipientName(sessData.shippingAddress.recipientName);
        setRecipientPhone(normalizePrefillPhone(sessData.shippingAddress.recipientPhone));
        setLine1(sessData.shippingAddress.line1);
        setPincode(sanitizePincodeInput(sessData.shippingAddress.pincode));
      }
      void loadAvailableOffers();
    } catch {
      setErrorMsg("Unable to initialise checkout session.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void initCheckout();
    const onAuthUpdated = () => {
      void initCheckout();
    };
    window.addEventListener("sj:auth-updated", onAuthUpdated);
    return () => {
      window.removeEventListener("sj:auth-updated", onAuthUpdated);
    };
  }, []);

  async function handleCheckPincode() {
    if (!/^[1-9][0-9]{5}$/.test(pincode.trim())) {
      setErrorMsg("Enter a valid 6-digit Indian PIN code.");
      return;
    }
    setErrorMsg("");
    const cartValueMinor = session?.breakdown.grandTotal.amountMinor ?? 0;
    const res = await fetch(
      `/api/storefront/shipping/serviceability?pincode=${encodeURIComponent(pincode.trim())}&cartValueMinor=${cartValueMinor}`
    );
    if (res.ok) {
      const data = (await res.json()) as ShippingServiceabilityResponse;
      setServiceability(data);
    }
  }

  async function applyCoupon(nextCode: string | null) {
    if (!session) return;
    setErrorMsg("");
    setApplyingPromo(true);
    try {
      const normalized = nextCode?.trim().toUpperCase() || null;
      const res = await fetch(
        `/api/storefront/checkout/sessions/${encodeURIComponent(session.id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ couponCode: normalized }),
        }
      );
      const data = (await res.json()) as CheckoutSessionResponse & {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(data.error?.message ?? "Failed to update promo code.");
        return;
      }
      setSession(data);
      setCouponCode(normalized ?? "");
    } catch {
      setErrorMsg("Network error while updating promo code.");
    } finally {
      setApplyingPromo(false);
    }
  }

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setErrorMsg("");
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        shippingAddress: {
          label: label.trim() || "Home",
          recipientName: recipientName.trim(),
          recipientPhone: recipientPhone.trim(),
          line1: line1.trim(),
          pincode: pincode.trim(),
        },
        deliveryOption,
      };
      const typedCoupon = couponCode.trim().toUpperCase();
      if (typedCoupon !== (session.couponCode ?? "")) {
        payload.couponCode = typedCoupon || null;
      }
      if (kycPan.trim()) {
        payload.kycPan = kycPan.trim().toUpperCase();
      }

      const res = await fetch(
        `/api/storefront/checkout/sessions/${encodeURIComponent(session.id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json()) as CheckoutSessionResponse & {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(data.error?.message ?? "Failed to update checkout details.");
        return;
      }
      setSession(data);
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePlaceOrder() {
    if (!session || submitting) return;
    setErrorMsg("");
    setSubmitting(true);
    try {
      const idempotencyKey = crypto.randomUUID();
      const res = await fetch(
        `/api/storefront/checkout/sessions/${encodeURIComponent(session.id)}/pay`,
        {
          method: "POST",
          headers: {
            "Idempotency-Key": idempotencyKey,
          },
        }
      );
      const data = (await res.json()) as {
        sessionId?: string;
        status?: string;
        gatewayProvider?: "RAZORPAY" | "CASHFREE";
        razorpayKeyId?: string | null;
        razorpayOrderId?: string | null;
        paymentSessionId?: string | null;
        amount?: { amountMinor?: number; currency?: string };
        orderId?: string | null;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(data.error?.message ?? "Payment initiation failed.");
        return;
      }

      if (
        data.status === "AWAITING_PAYMENT" &&
        data.razorpayOrderId &&
        data.razorpayKeyId
      ) {
        try {
          const Razorpay = await loadRazorpaySdk();
          const currentSessionId = session.id;
          const rzp = new Razorpay({
            key: data.razorpayKeyId,
            amount: data.amount?.amountMinor ?? session.breakdown.grandTotal.amountMinor,
            currency: "INR",
            name: "Shri Gaajanmaa Silver",
            description: "Hallmarked Silver Jewellery & Silverware",
            order_id: data.razorpayOrderId,
            prefill: {
              name: recipientName || undefined,
              contact: recipientPhone || undefined,
            },
            theme: { color: "#0b0c10" },
            handler: (response) => {
              void (async () => {
                setSubmitting(true);
                setErrorMsg("");
                try {
                  const verifyRes = await fetch(
                    `/api/storefront/checkout/sessions/${encodeURIComponent(currentSessionId)}/verify-razorpay`,
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        razorpayOrderId: response.razorpay_order_id,
                        razorpayPaymentId: response.razorpay_payment_id,
                        razorpaySignature: response.razorpay_signature,
                      }),
                    }
                  );
                  const verifyData = (await verifyRes.json()) as {
                    error?: { message?: string };
                  };
                  if (!verifyRes.ok) {
                    setErrorMsg(
                      verifyData.error?.message ??
                        "Payment captured but verification is pending. Please check your orders."
                    );
                    return;
                  }
                  window.dispatchEvent(new Event("sj:cart-updated"));
                  router.push(
                    `/checkout/confirmation?sessionId=${encodeURIComponent(currentSessionId)}`
                  );
                } catch {
                  setErrorMsg(
                    "Network error while verifying payment. Please refresh your order confirmation page."
                  );
                } finally {
                  setSubmitting(false);
                }
              })();
            },
            modal: {
              ondismiss: () => {
                setErrorMsg(
                  "Payment cancelled before completion. Your items are still in checkout."
                );
              },
            },
          });
          rzp.on("payment.failed", (failure) => {
            setErrorMsg(
              failure.error?.description ??
                "Payment failed at your bank or UPI app. Please try again."
            );
          });
          rzp.open();
          return;
        } catch (err) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Unable to open Razorpay checkout. Please try again."
          );
          return;
        }
      }

      window.dispatchEvent(new Event("sj:cart-updated"));
      router.push(
        `/checkout/confirmation?sessionId=${encodeURIComponent(session.id)}`
      );
    } catch {
      setErrorMsg("Network error while placing order.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <section className={styles.section}>
        <p className={styles.muted}>Preparing secure checkout...</p>
      </section>
    );
  }

  if (!authenticated) {
    return (
      <section className={styles.section}>
        <h1 className={styles.heading}>Checkout</h1>
        <div className={styles.authGate}>
          <p className={styles.muted}>
            Sign in with your mobile number to continue to secure checkout. Your
            guest cart will merge automatically.
          </p>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => setAuthModalOpen(true)}
          >
            Sign in to Checkout
          </button>
          <Link href="/cart" className={styles.secondaryLink}>
            Back to Cart
          </Link>
        </div>
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={() => {
            setAuthModalOpen(false);
            void initCheckout();
          }}
        />
      </section>
    );
  }

  if (!session) {
    return (
      <section className={styles.section}>
        <h1 className={styles.heading}>Checkout</h1>
        <p className={styles.errorText}>{errorMsg || "Your cart is empty."}</p>
        <Link href="/collections/all" className={styles.secondaryLink}>
          Explore Collection
        </Link>
      </section>
    );
  }

  const totalTax =
    session.breakdown.cgstTotal.amountMinor +
    session.breakdown.sgstTotal.amountMinor +
    session.breakdown.igstTotal.amountMinor;

  return (
    <section className={styles.section} aria-labelledby="checkout-heading">
      <div className={styles.headerRow}>
        <h1 id="checkout-heading" className={styles.heading}>
          Secure Checkout
        </h1>
        <Link href="/cart" className={styles.secondaryLink}>
          Return to Cart
        </Link>
      </div>

      {errorMsg ? (
        <p className={styles.errorText} role="alert">
          {errorMsg}
        </p>
      ) : null}

      <div className={styles.layout}>
        <form className={styles.formCol} onSubmit={(e) => void handleSaveDetails(e)}>
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Shipping Address</legend>
            <div className={styles.fieldGrid}>
              <label className={styles.field}>
                <span>Full Name</span>
                <input
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className={styles.input}
                />
              </label>
              <label className={styles.field}>
                <span>Mobile (+91)</span>
                <input
                  required
                  type="tel"
                  inputMode="tel"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="9876543210"
                  className={styles.input}
                />
              </label>
              <label className={`${styles.field} ${styles.fullWidth}`}>
                <span>Address Line 1</span>
                <input
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="House/Flat, Street, Locality"
                  className={styles.input}
                />
              </label>
              <label className={styles.field}>
                <span>PIN Code</span>
                <div className={styles.inlineRow}>
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder="500084"
                    value={pincode}
                    onChange={(e) => {
                      setPincode(sanitizePincodeInput(e.target.value));
                      setServiceability(null);
                    }}
                    className={styles.input}
                  />
                  <button
                    type="button"
                    className={styles.outlineButton}
                    onClick={() => void handleCheckPincode()}
                  >
                    Check
                  </button>
                </div>
              </label>
              <label className={styles.field}>
                <span>Label</span>
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className={styles.input}
                />
              </label>
            </div>
            {serviceability ? (
              <p className={styles.infoNote}>
                {serviceability.serviceable
                  ? `Deliverable to ${serviceability.city ?? pincode} in ${serviceability.etaMinDays}–${serviceability.etaMaxDays} days (COD: ${serviceability.codAvailable ? "Available" : "Not available"}).`
                  : "This PIN code is currently unserviceable for insured silver delivery."}
              </p>
            ) : null}
          </fieldset>

          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Delivery Option</legend>
            <div className={styles.radioList}>
              <label className={styles.radioItem}>
                <input
                  type="radio"
                  name="deliveryOption"
                  checked={deliveryOption === "INSURED_STANDARD"}
                  onChange={() => setDeliveryOption("INSURED_STANDARD")}
                />
                <span>Insured Standard Delivery (Prepaid)</span>
              </label>
              <label className={styles.radioItem}>
                <input
                  type="radio"
                  name="deliveryOption"
                  checked={deliveryOption === "INSURED_EXPRESS"}
                  onChange={() => setDeliveryOption("INSURED_EXPRESS")}
                />
                <span>Insured Express Delivery (Prepaid)</span>
              </label>
              <label className={styles.radioItem}>
                <input
                  type="radio"
                  name="deliveryOption"
                  checked={deliveryOption === "INSURED_COD"}
                  onChange={() => setDeliveryOption("INSURED_COD")}
                />
                <span>
                  Insured Cash on Delivery
                  {!session.readiness.codAvailable
                    ? ` (Unavailable: ${session.readiness.codBlockedReason ?? "limit exceeded"})`
                    : ""}
                </span>
              </label>
            </div>
          </fieldset>

          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Offer Code &amp; Compliance</legend>
            <div className={styles.fieldGrid}>
              <label className={`${styles.field} ${styles.fullWidth}`}>
                <span>Promo Code (optional)</span>
                <div className={styles.promoApplyRow}>
                  <input
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code (e.g. FESTIVE925)"
                    className={styles.input}
                  />
                  <button
                    type="button"
                    className={styles.promoButton}
                    disabled={applyingPromo || !couponCode.trim()}
                    onClick={() => void applyCoupon(couponCode)}
                  >
                    {applyingPromo ? "Applying..." : "Apply"}
                  </button>
                  {session.couponCode ? (
                    <button
                      type="button"
                      className={styles.outlineButton}
                      disabled={applyingPromo}
                      onClick={() => void applyCoupon(null)}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </label>

              {session.readiness.kycPanRequired ? (
                <label className={`${styles.field} ${styles.fullWidth}`}>
                  <span>PAN Number (Required ≥ ₹2,00,000)</span>
                  <input
                    required
                    value={kycPan}
                    onChange={(e) => setKycPan(e.target.value)}
                    placeholder="ABCDE1234F"
                    className={styles.input}
                  />
                </label>
              ) : null}
            </div>

            {session.breakdown.promotion ? (
              session.breakdown.promotion.applied ? (
                <p className={styles.promoStatusOk}>
                  Coupon <strong>{session.breakdown.promotion.code}</strong> applied — you save{" "}
                  <strong>{formatInrPaise(session.breakdown.discountTotal.amountMinor)}</strong>!
                </p>
              ) : (
                <p className={styles.promoStatusErr} role="alert">
                  <strong>{session.breakdown.promotion.code}:</strong>{" "}
                  {formatPromoReason(session.breakdown.promotion.reason)}
                </p>
              )
            ) : null}

            {availableOffers.length > 0 ? (
              <div className={styles.offersWrap}>
                <p className={styles.offersHeading}>Available Offers For You</p>
                <div className={styles.offersList}>
                  {availableOffers.map((offer) => {
                    const isApplied =
                      session.breakdown.promotion?.applied === true &&
                      session.breakdown.promotion.code === offer.code;
                    return (
                      <div
                        key={offer.id}
                        className={`${styles.offerCard} ${isApplied ? styles.offerCardApplied : ""}`}
                      >
                        <div className={styles.offerMeta}>
                          <div className={styles.offerTitleRow}>
                            <span className={styles.offerCode}>{offer.code}</span>
                            {offer.visibility === "PRIVATE" ? (
                              <span className={styles.offerBadgeExclusive}>
                                Exclusive for you
                              </span>
                            ) : null}
                          </div>
                          <span className={styles.offerTitle}>{offer.title}</span>
                          <span className={styles.offerSub}>{formatOfferLabel(offer)}</span>
                        </div>
                        <button
                          type="button"
                          disabled={applyingPromo || isApplied}
                          className={`${styles.offerActionBtn} ${isApplied ? styles.offerActionBtnApplied : ""}`}
                          onClick={() => void applyCoupon(offer.code)}
                        >
                          {isApplied ? "Applied ✓" : "Apply"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </fieldset>

          <button
            type="submit"
            className={styles.outlineButton}
            disabled={submitting}
          >
            {submitting ? "Updating..." : "Save & Recalculate Totals"}
          </button>
        </form>

        <aside className={styles.summaryCol} aria-label="Order summary">
          <div className={styles.summaryCard}>
            <h2 className={styles.summaryHeading}>Order Summary</h2>
            <ul className={styles.lineList}>
              {session.breakdown.lines.map((line) => (
                <li key={line.variantId} className={styles.lineItem}>
                  <span>
                    {line.title} × {line.quantity}
                  </span>
                  <span>{formatInrPaise(line.lineTotal.amountMinor)}</span>
                </li>
              ))}
            </ul>

            <dl className={styles.summaryList}>
              <div className={styles.summaryRow}>
                <dt>Subtotal</dt>
                <dd>{formatInrPaise(session.breakdown.subtotal.amountMinor)}</dd>
              </div>
              {session.breakdown.discountTotal.amountMinor > 0 ? (
                <div className={styles.summaryRow}>
                  <dt>
                    Discount
                    {session.breakdown.promotion?.applied
                      ? ` (${session.breakdown.promotion.code})`
                      : ""}
                  </dt>
                  <dd>
                    -{formatInrPaise(session.breakdown.discountTotal.amountMinor)}
                  </dd>
                </div>
              ) : null}
              <div className={styles.summaryRow}>
                <dt>Insured Shipping</dt>
                <dd>
                  {session.breakdown.shippingFee.amountMinor === 0
                    ? "Free"
                    : formatInrPaise(session.breakdown.shippingFee.amountMinor)}
                </dd>
              </div>
              <div className={styles.summaryRow}>
                <dt>GST (3%)</dt>
                <dd>{formatInrPaise(totalTax)}</dd>
              </div>
              <div className={`${styles.summaryRow} ${styles.totalRow}`}>
                <dt>Total</dt>
                <dd>{formatInrPaise(session.breakdown.grandTotal.amountMinor)}</dd>
              </div>
            </dl>

            <button
              type="button"
              className={styles.primaryButton}
              disabled={submitting || !session.readiness.canInitiatePayment}
              onClick={() => void handlePlaceOrder()}
            >
              {submitting ? "Processing..." : "Place Order"}
            </button>

            {!session.readiness.canInitiatePayment ? (
              <p className={styles.infoNote}>
                Complete &amp; save:{" "}
                {session.readiness.missingRequirements.join(", ")}
              </p>
            ) : null}
          </div>
        </aside>
      </div>
    </section>
  );
}
