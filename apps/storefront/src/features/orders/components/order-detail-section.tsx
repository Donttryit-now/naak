"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { OrderDetailResponse } from "@silver/api-contracts";

interface CancellationRequestView {
  id: string;
  orderId: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  adminMessage: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

interface ReturnRequestView {
  id: string;
  orderLineId: string;
  itemTitle: string | null;
  qty: number;
  reasonCode: string;
  customerNote: string | null;
  returnChannel: string;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
  quarantineStatus: string;
  adminMessage: string | null;
  approvedAt: string | null;
  createdAt: string;
}

interface RefundView {
  id: string;
  returnId: string | null;
  creditNoteNumber: string;
  amountPaise: number;
  status: string;
  createdAt: string;
}

interface OrderLifecycleResponse {
  orderId: string;
  fulfillmentStatus: string;
  paymentStatus: string;
  shipment: {
    id: string;
    carrierTier: string;
    awbNumber: string | null;
    status: string;
    manifestedAt: string | null;
    deliveredAt: string | null;
  } | null;
  cancellationRequests: CancellationRequestView[];
  returns: ReturnRequestView[];
  refunds: RefundView[];
}

const CANCEL_REASONS = [
  "Ordered by mistake",
  "Found a better design / size",
  "Delivery time is too long",
  "Need to change shipping address",
  "Other",
];

const RETURN_REASONS = [
  "Size or fit issue",
  "Damaged or tampered package",
  "Item does not match description",
  "Purity / hallmark concern",
  "Changed mind (within return window)",
];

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

function formatWeightMg(mg: number): string {
  return `${(mg / 1000).toFixed(2)} g`;
}

function formatIstDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function badgeStyle(tone: "ok" | "warn" | "danger" | "neutral"): React.CSSProperties {
  if (tone === "ok") {
    return {
      background: "#ecfdf5",
      color: "#065f46",
      border: "1px solid #a7f3d0",
    };
  }
  if (tone === "warn") {
    return {
      background: "#fffbeb",
      color: "#92400e",
      border: "1px solid #fde68a",
    };
  }
  if (tone === "danger") {
    return {
      background: "#fef2f2",
      color: "#991b1b",
      border: "1px solid #fecaca",
    };
  }
  return {
    background: "#f4f4f5",
    color: "#3f3f46",
    border: "1px solid #e4e4e7",
  };
}

function returnStatusLabel(r: ReturnRequestView): {
  label: string;
  tone: "ok" | "warn" | "danger" | "neutral";
} {
  if (r.approvalStatus === "REJECTED" || r.quarantineStatus === "QC_REJECTED") {
    return { label: "Return Declined", tone: "danger" };
  }
  if (r.quarantineStatus === "QC_APPROVED_RESTOCKED") {
    return { label: "Return Approved & QC Passed", tone: "ok" };
  }
  if (r.quarantineStatus === "RETURNED_QUARANTINE") {
    return { label: "Received — Purity Check in Progress", tone: "warn" };
  }
  if (r.approvalStatus === "APPROVED" || r.quarantineStatus === "IN_TRANSIT") {
    return { label: "Return Approved — Pickup / In Transit", tone: "ok" };
  }
  return { label: "Pending Admin Approval", tone: "warn" };
}

export function OrderDetailSection({ orderId }: { orderId: string }) {
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<OrderDetailResponse | null>(null);
  const [lifecycle, setLifecycle] = useState<OrderLifecycleResponse | null>(null);
  const [invoice, setInvoice] = useState<Record<string, unknown> | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Cancel request form state
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0]!);
  const [cancelDetails, setCancelDetails] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Return request form state
  const [returnLineId, setReturnLineId] = useState("");
  const [returnQty, setReturnQty] = useState("1");
  const [returnReason, setReturnReason] = useState(RETURN_REASONS[0]!);
  const [returnNote, setReturnNote] = useState("");
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const loadAll = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setLoading(true);
      try {
        const [oRes, lRes] = await Promise.all([
          fetch(`/api/storefront/orders/${encodeURIComponent(orderId)}`, {
            cache: "no-store",
          }),
          fetch(`/api/storefront/orders/${encodeURIComponent(orderId)}/lifecycle`, {
            cache: "no-store",
          }),
        ]);
        if (!oRes.ok) {
          if (!opts?.silent) {
            setErrorMsg(
              oRes.status === 401
                ? "Please sign in to view this order."
                : "Order not found."
            );
          }
          return;
        }
        const orderData = (await oRes.json()) as OrderDetailResponse;
        setOrder(orderData);
        if (orderData.lines[0]) {
          setReturnLineId((cur) => cur || orderData.lines[0]!.id);
        }
        if (lRes.ok) {
          const lc = (await lRes.json()) as OrderLifecycleResponse;
          setLifecycle(lc);
        }
      } catch {
        if (!opts?.silent) setErrorMsg("Network error loading order details.");
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [orderId]
  );

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Real-time poll every 15s while visible so admin approval messages appear live
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadAll({ silent: true });
      }
    }, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadAll({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadAll]);

  const fulfillment = lifecycle?.fulfillmentStatus ?? order?.fulfillmentStatus ?? "";
  const cancelRequests = lifecycle?.cancellationRequests ?? [];
  const returnRequests = lifecycle?.returns ?? [];
  const refunds = lifecycle?.refunds ?? [];

  const hasPendingOrApprovedCancel = cancelRequests.some(
    (c) => c.status === "PENDING" || c.status === "APPROVED"
  );
  const canRequestCancel =
    (fulfillment === "CONFIRMED" ||
      fulfillment === "PACKED" ||
      fulfillment === "SHIPPED") &&
    !hasPendingOrApprovedCancel;

  const isDeliveredOrder =
    fulfillment === "DELIVERED" || fulfillment === "POS_HANDOVER";

  const returnableLines = useMemo(() => {
    if (!order) return [];
    return order.lines
      .map((line) => {
        const claimed = returnRequests
          .filter(
            (r) =>
              r.orderLineId === line.id &&
              r.quarantineStatus !== "QC_REJECTED" &&
              r.approvalStatus !== "REJECTED"
          )
          .reduce((sum, r) => sum + r.qty, 0);
        return {
          ...line,
          remainingQty: Math.max(0, line.quantity - claimed),
        };
      })
      .filter((l) => l.remainingQty > 0);
  }, [order, returnRequests]);

  async function handleRequestCancel(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    const fullReason = cancelDetails.trim()
      ? `${cancelReason}: ${cancelDetails.trim()}`
      : cancelReason;
    setSubmittingCancel(true);
    try {
      const res = await fetch(
        `/api/storefront/orders/${encodeURIComponent(orderId)}/cancel-request`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: fullReason }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "Unable to submit cancellation request.");
        return;
      }
      setStatusMsg(
        "Your cancellation request has been submitted and is awaiting admin approval."
      );
      setCancelDetails("");
      await loadAll({ silent: true });
    } catch {
      setErrorMsg("Network error submitting cancellation request.");
    } finally {
      setSubmittingCancel(false);
    }
  }

  async function handleRequestReturn(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    const targetLine =
      returnableLines.find((l) => l.id === returnLineId) ?? returnableLines[0];
    if (!targetLine) {
      setErrorMsg("No eligible items remain for return on this order.");
      return;
    }
    const qtyNum = Math.max(1, Number.parseInt(returnQty, 10) || 1);
    if (qtyNum > targetLine.remainingQty) {
      setErrorMsg(`You can return at most ${targetLine.remainingQty} unit(s) of this item.`);
      return;
    }
    setSubmittingReturn(true);
    try {
      const res = await fetch("/api/storefront/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          orderLineId: targetLine.id,
          qty: qtyNum,
          reasonCode: returnReason,
          customerNote: returnNote.trim() || undefined,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "Unable to submit return request.");
        return;
      }
      setStatusMsg(
        "Your return request has been submitted and is awaiting admin approval."
      );
      setReturnNote("");
      await loadAll({ silent: true });
    } catch {
      setErrorMsg("Network error submitting return request.");
    } finally {
      setSubmittingReturn(false);
    }
  }

  async function handleViewInvoice() {
    setErrorMsg("");
    const res = await fetch(
      `/api/storefront/orders/${encodeURIComponent(orderId)}/invoice`,
      { cache: "no-store" }
    );
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown> & {
      error?: { message?: string };
    };
    if (!res.ok) {
      setErrorMsg(body.error?.message ?? "Unable to load GST invoice.");
      return;
    }
    setInvoice(body);
  }

  if (loading) {
    return (
      <p style={{ fontSize: 14, color: "var(--color-text-muted)" }}>
        Loading order details...
      </p>
    );
  }

  if (!order) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <p style={{ color: "#b91c1c", fontSize: 14 }}>{errorMsg || "Order not found."}</p>
        <Link href="/account/orders" style={{ fontSize: 13, color: "var(--color-text-primary)" }}>
          ← Back to My Orders
        </Link>
      </div>
    );
  }

  const totalTax =
    order.cgstTotal.amountMinor +
    order.sgstTotal.amountMinor +
    order.igstTotal.amountMinor;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14 }}>
        <div>
          <Link
            href="/account/orders"
            style={{ fontSize: 13, color: "var(--color-text-muted)", textDecoration: "none" }}
          >
            ← Back to My Orders
          </Link>
          <h1 style={{ margin: "8px 0 6px", fontSize: 28, fontWeight: 400 }}>
            Order #{order.orderNumber}
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "var(--color-text-muted)" }}>
            Placed on {formatIstDateTime(order.createdAt)} IST · GST Invoice:{" "}
            <strong>{order.gstInvoiceNumber}</strong>
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                padding: "3px 10px",
                borderRadius: 999,
                ...badgeStyle(order.paymentStatus === "PAID" ? "ok" : "warn"),
              }}
            >
              Payment: {order.paymentStatus}
            </span>
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                padding: "3px 10px",
                borderRadius: 999,
                ...badgeStyle(
                  fulfillment === "DELIVERED" || fulfillment === "POS_HANDOVER"
                    ? "ok"
                    : fulfillment === "CANCELLED"
                      ? "danger"
                      : "neutral"
                ),
              }}
            >
              Status: {fulfillment}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleViewInvoice()}
          style={{
            height: 38,
            padding: "0 16px",
            border: "1px solid var(--color-text-primary)",
            background: "transparent",
            color: "var(--color-text-primary)",
            cursor: "pointer",
            fontSize: 13,
          }}
        >
          View GST Invoice
        </button>
      </div>

      {statusMsg ? (
        <div
          style={{
            padding: "12px 16px",
            border: "1px solid #a7f3d0",
            background: "#ecfdf5",
            color: "#065f46",
            fontSize: 13.5,
          }}
        >
          {statusMsg}
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          style={{
            padding: "12px 16px",
            border: "1px solid #fecaca",
            background: "#fef2f2",
            color: "#991b1b",
            fontSize: 13.5,
          }}
        >
          {errorMsg}
        </div>
      ) : null}

      {/* Admin Status & Messages for Cancellation Requests */}
      {cancelRequests.map((cr) => {
        const tone =
          cr.status === "APPROVED"
            ? "ok"
            : cr.status === "REJECTED"
              ? "danger"
              : "warn";
        const heading =
          cr.status === "APPROVED"
            ? "Your cancellation request was approved"
            : cr.status === "REJECTED"
              ? "Your cancellation request was declined"
              : "Cancellation request pending admin approval";
        return (
          <section
            key={cr.id}
            style={{
              padding: 18,
              borderRadius: 6,
              ...badgeStyle(tone),
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <strong style={{ fontSize: 14.5 }}>{heading}</strong>
              <span style={{ fontSize: 12 }}>
                {formatIstDateTime(cr.reviewedAt ?? cr.createdAt)} IST
              </span>
            </div>
            <p style={{ margin: "6px 0 0", fontSize: 13 }}>
              Your reason: {cr.reason}
            </p>
            {cr.adminMessage ? (
              <p
                style={{
                  margin: "10px 0 0",
                  padding: "10px 12px",
                  background: "rgba(255,255,255,0.7)",
                  borderRadius: 4,
                  fontSize: 13.5,
                }}
              >
                <strong>Message from Shri Gaajanmaa Silver:</strong> {cr.adminMessage}
              </p>
            ) : null}
          </section>
        );
      })}

      {/* Admin Status & Messages for Return Requests */}
      {returnRequests.map((ret) => {
        const st = returnStatusLabel(ret);
        const linkedRefund = refunds.find((rf) => rf.returnId === ret.id);
        return (
          <section
            key={ret.id}
            style={{
              padding: 18,
              borderRadius: 6,
              ...badgeStyle(st.tone),
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <strong style={{ fontSize: 14.5 }}>
                Return Request: {st.label}
              </strong>
              <span style={{ fontSize: 12 }}>
                {formatIstDateTime(ret.approvedAt ?? ret.createdAt)} IST
              </span>
            </div>
            <p style={{ margin: "6px 0 0", fontSize: 13 }}>
              Item: <strong>{ret.itemTitle ?? "Ordered item"}</strong> (Qty: {ret.qty}) · Reason: {ret.reasonCode}
            </p>
            {ret.customerNote ? (
              <p style={{ margin: "4px 0 0", fontSize: 12.5 }}>Your note: {ret.customerNote}</p>
            ) : null}
            {ret.adminMessage ? (
              <p
                style={{
                  margin: "10px 0 0",
                  padding: "10px 12px",
                  background: "rgba(255,255,255,0.7)",
                  borderRadius: 4,
                  fontSize: 13.5,
                }}
              >
                <strong>Message from Shri Gaajanmaa Silver:</strong> {ret.adminMessage}
              </p>
            ) : null}
            {linkedRefund ? (
              <p style={{ margin: "8px 0 0", fontSize: 13 }}>
                <strong>Refund Issued:</strong> {formatInrPaise(linkedRefund.amountPaise)} · Credit Note{" "}
                <code>{linkedRefund.creditNoteNumber}</code> ({linkedRefund.status})
              </p>
            ) : null}
          </section>
        );
      })}

      {/* Ordered Items */}
      <section style={{ border: "1px solid var(--color-border-subtle)", padding: 20 }}>
        <h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 500 }}>
          Ordered Items ({order.lines.length})
        </h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {order.lines.map((line) => (
            <div
              key={line.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
                paddingBottom: 14,
                borderBottom: "1px solid var(--color-border-subtle)",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <strong style={{ fontSize: 15, fontWeight: 500 }}>
                  {line.titleSnapshot}
                </strong>
                <span style={{ fontSize: 12.5, color: "var(--color-text-muted)" }}>
                  Purity: {line.purity} · HSN: {line.hsnCode} · Qty: {line.quantity}
                </span>
                <span style={{ fontSize: 12.5, color: "var(--color-text-muted)" }}>
                  Weight: Gross {formatWeightMg(line.unitWeight.grossMg)} / Less{" "}
                  {formatWeightMg(line.unitWeight.lessMg)} / Net{" "}
                  {formatWeightMg(line.unitWeight.netMg)}
                </span>
                <span style={{ fontSize: 12, color: "var(--color-text-muted)" }}>
                  Rate {formatInrPaise(line.appliedRatePerGram.amountMinor)}/g · Metal{" "}
                  {formatInrPaise(line.metalBase.amountMinor)} · Making{" "}
                  {formatInrPaise(line.makingCharge.amountMinor)} · Stone{" "}
                  {formatInrPaise(line.stoneCharge.amountMinor)} · GST{" "}
                  {formatInrPaise(line.tax.amountMinor)}
                </span>
              </div>
              <div style={{ fontSize: 16, fontWeight: 500 }}>
                {formatInrPaise(line.lineTotal.amountMinor)}
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <dl
          style={{
            margin: "16px 0 0",
            display: "grid",
            gridTemplateColumns: "1fr auto",
            gap: "6px 16px",
            maxWidth: 340,
            marginLeft: "auto",
            fontSize: 14,
          }}
        >
          <dt style={{ color: "var(--color-text-muted)" }}>Subtotal</dt>
          <dd style={{ margin: 0 }}>{formatInrPaise(order.subtotal.amountMinor)}</dd>
          {order.discountTotal.amountMinor > 0 ? (
            <>
              <dt style={{ color: "var(--color-text-muted)" }}>Discount</dt>
              <dd style={{ margin: 0 }}>
                -{formatInrPaise(order.discountTotal.amountMinor)}
              </dd>
            </>
          ) : null}
          <dt style={{ color: "var(--color-text-muted)" }}>Insured Shipping</dt>
          <dd style={{ margin: 0 }}>
            {order.shippingFee.amountMinor === 0
              ? "Free"
              : formatInrPaise(order.shippingFee.amountMinor)}
          </dd>
          <dt style={{ color: "var(--color-text-muted)" }}>GST (3%)</dt>
          <dd style={{ margin: 0 }}>{formatInrPaise(totalTax)}</dd>
          <dt style={{ fontWeight: 600, paddingTop: 6, borderTop: "1px solid var(--color-border-subtle)" }}>
            Grand Total
          </dt>
          <dd style={{ margin: 0, fontWeight: 600, paddingTop: 6, borderTop: "1px solid var(--color-border-subtle)" }}>
            {formatInrPaise(order.grandTotal.amountMinor)}
          </dd>
        </dl>
      </section>

      {/* Shipping & Tracking */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
        <section style={{ border: "1px solid var(--color-border-subtle)", padding: 18 }}>
          <h2 style={{ margin: "0 0 10px", fontSize: 15, fontWeight: 600 }}>
            Shipping Address
          </h2>
          {order.shippingAddress ? (
            <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>
              <div><strong>{order.shippingAddress.recipientName}</strong></div>
              <div>{order.shippingAddress.line1}</div>
              <div>PIN: {order.shippingAddress.pincode}</div>
              <div>Phone: {order.shippingAddress.recipientPhone}</div>
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: "var(--color-text-muted)" }}>
              Showroom / POS handover order.
            </p>
          )}
        </section>

        <section style={{ border: "1px solid var(--color-border-subtle)", padding: 18 }}>
          <h2 style={{ margin: "0 0 10px", fontSize: 15, fontWeight: 600 }}>
            Shipment Tracking
          </h2>
          {lifecycle?.shipment ? (
            <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>
              <div>Carrier: <strong>{lifecycle.shipment.carrierTier}</strong></div>
              <div>Status: <strong>{lifecycle.shipment.status}</strong></div>
              {lifecycle.shipment.awbNumber ? (
                <div>AWB: <code>{lifecycle.shipment.awbNumber}</code></div>
              ) : null}
              {lifecycle.shipment.deliveredAt ? (
                <div>Delivered: {formatIstDateTime(lifecycle.shipment.deliveredAt)} IST</div>
              ) : null}
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: "var(--color-text-muted)" }}>
              {fulfillment === "CANCELLED"
                ? "Order was cancelled before delivery."
                : "Shipment tracking will appear here once dispatched."}
            </p>
          )}
        </section>
      </div>

      {/* Action: Request Cancellation (for confirmed/undelivered orders) */}
      {canRequestCancel ? (
        <form
          onSubmit={(e) => void handleRequestCancel(e)}
          style={{
            border: "1px solid var(--color-border-subtle)",
            padding: 20,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 500 }}>
            Request Order Cancellation
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: "var(--color-text-muted)" }}>
            Cancellation requests are reviewed by our team before the order is cancelled. You will see our response right here on this page.
          </p>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span>Reason for cancellation</span>
            <select
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              style={{ height: 40, padding: "0 10px", border: "1px solid var(--color-border-subtle)" }}
            >
              {CANCEL_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span>Additional details (optional)</span>
            <textarea
              rows={2}
              maxLength={250}
              value={cancelDetails}
              onChange={(e) => setCancelDetails(e.target.value)}
              placeholder="Share any details to help our team process your request..."
              style={{ padding: 10, border: "1px solid var(--color-border-subtle)", fontFamily: "inherit" }}
            />
          </label>
          <button
            type="submit"
            disabled={submittingCancel}
            style={{
              width: "fit-content",
              height: 40,
              padding: "0 20px",
              border: "1px solid #991b1b",
              background: "#ffffff",
              color: "#991b1b",
              fontSize: 13.5,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            {submittingCancel ? "Submitting..." : "Submit Cancellation Request"}
          </button>
        </form>
      ) : null}

      {/* Action: Request Return (for delivered orders) */}
      {isDeliveredOrder && returnableLines.length > 0 ? (
        <form
          onSubmit={(e) => void handleRequestReturn(e)}
          style={{
            border: "1px solid var(--color-border-subtle)",
            padding: 20,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 500 }}>
            Request Return
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: "var(--color-text-muted)" }}>
            Our team will review and approve your return request before pickup/inspection. You will see the approval message right here once reviewed.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span>Item to return</span>
              <select
                value={returnLineId}
                onChange={(e) => setReturnLineId(e.target.value)}
                style={{ height: 40, padding: "0 10px", border: "1px solid var(--color-border-subtle)" }}
              >
                {returnableLines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.titleSnapshot} (up to {l.remainingQty})
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span>Quantity</span>
              <input
                type="number"
                min={1}
                value={returnQty}
                onChange={(e) => setReturnQty(e.target.value)}
                style={{ height: 40, padding: "0 10px", border: "1px solid var(--color-border-subtle)" }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span>Reason</span>
              <select
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                style={{ height: 40, padding: "0 10px", border: "1px solid var(--color-border-subtle)" }}
              >
                {RETURN_REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>
          </div>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span>Additional details (optional)</span>
            <textarea
              rows={2}
              maxLength={400}
              value={returnNote}
              onChange={(e) => setReturnNote(e.target.value)}
              placeholder="Describe the condition or reason for return..."
              style={{ padding: 10, border: "1px solid var(--color-border-subtle)", fontFamily: "inherit" }}
            />
          </label>
          <button
            type="submit"
            disabled={submittingReturn}
            style={{
              width: "fit-content",
              height: 40,
              padding: "0 20px",
              border: "1px solid var(--color-text-primary)",
              background: "var(--color-text-primary)",
              color: "var(--color-text-inverse)",
              fontSize: 13.5,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            {submittingReturn ? "Submitting..." : "Submit Return Request"}
          </button>
        </form>
      ) : null}

      {invoice ? (
        <section style={{ border: "1px solid var(--color-border-subtle)", padding: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>GST Tax Invoice</h2>
            <button
              type="button"
              onClick={() => setInvoice(null)}
              style={{ padding: "4px 10px", border: "1px solid var(--color-border-subtle)", background: "transparent", cursor: "pointer" }}
            >
              Close
            </button>
          </div>
          <pre style={{ margin: 0, fontSize: 11.5, background: "#f4f4f5", padding: 12, overflowX: "auto" }}>
            {JSON.stringify(invoice, null, 2)}
          </pre>
        </section>
      ) : null}
    </div>
  );
}
