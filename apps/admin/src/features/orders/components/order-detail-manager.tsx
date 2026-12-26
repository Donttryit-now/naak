"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DataTable } from "../../../components/data-grid/data-table";
import { ImageInput } from "../../../components/ui/image-input";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";
import { formatInrPaise, formatWeightMg } from "../../../lib/config/api";
import type { AdminCancellationRequestRow, AdminOrderDetailPayload } from "../types";

export function OrderDetailManager({ orderId }: { orderId: string }) {
  const [data, setData] = useState<AdminOrderDetailPayload | null>(null);
  const [invoice, setInvoice] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [proofKey, setProofKey] = useState("");
  const [sealSerial, setSealSerial] = useState("");
  const [weightGrams, setWeightGrams] = useState("");
  const [cancelReply, setCancelReply] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!orderId) return;
    if (!opts?.silent) setLoading(true);
    try {
      const res = await fetch(`/admin/api/admin/orders/${encodeURIComponent(orderId)}`, {
        cache: "no-store",
      });
      const body = (await res.json().catch(() => ({}))) as AdminOrderDetailPayload & {
        error?: { message?: string };
      };
      if (!res.ok) {
        if (!opts?.silent) setErr(body.error?.message ?? "Order not found.");
        return;
      }
      setData(body);
      if (body.shipment) {
        setSealSerial((cur) => cur || body.shipment?.tamper_seal_serial || "");
        setWeightGrams((cur) =>
          cur || (body.shipment?.weighed_package_grams ? String(body.shipment.weighed_package_grams) : "")
        );
      }
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void load({ silent: true });
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [load]);

  async function transitionStatus(next: "PACKED" | "SHIPPED" | "DELIVERED" | "CANCELLED") {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/admin/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fulfillmentStatus: next, note: note.trim() || undefined }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Status transition rejected.");
        return;
      }
      setMsg(`Order transitioned to ${next}.`);
      setNote("");
      await load({ silent: true });
    } finally {
      setBusy(false);
    }
  }

  async function decideCancel(
    cr: AdminCancellationRequestRow,
    decision: "APPROVE" | "REJECT"
  ) {
    if (
      decision === "APPROVE" &&
      !window.confirm("Approve cancellation? This marks the order CANCELLED and restores stock.")
    ) {
      return;
    }
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const adminMessage =
        cancelReply[cr.id]?.trim() ||
        (decision === "APPROVE"
          ? "Your cancellation request has been approved. If prepaid, your refund will be processed shortly."
          : "Your cancellation request could not be approved as the order is already being processed.");
      const res = await fetch(
        `/admin/api/admin/orders/cancellation-requests/${encodeURIComponent(cr.id)}/decide`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, adminMessage }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to update cancellation request.");
        return;
      }
      setMsg(
        decision === "APPROVE"
          ? "Cancellation approved, inventory restored, and message sent to customer."
          : "Cancellation declined and message sent to customer."
      );
      await load({ silent: true });
    } finally {
      setBusy(false);
    }
  }

  async function createShipment() {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/admin/api/admin/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const body = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to create shipment.");
        return;
      }
      setMsg(`Shipment ${body.id ?? ""} created.`);
      await load({ silent: true });
    } finally {
      setBusy(false);
    }
  }

  async function attachProof(shipmentId: string) {
    const cleanSeal = sealSerial.trim();
    const grams = Number.parseInt(weightGrams.trim(), 10);
    const cleanKey = proofKey.trim();
    if (cleanSeal.length < 4) {
      setErr("Enter a tamper-seal serial (at least 4 characters).");
      return;
    }
    if (!Number.isSafeInteger(grams) || grams <= 0) {
      setErr("Enter a valid positive package weight in grams.");
      return;
    }
    if (cleanKey.length < 5) {
      setErr("Upload or enter a dispatch proof R2 key.");
      return;
    }
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/admin/api/admin/shipments/${encodeURIComponent(shipmentId)}/dispatch-proof`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tamperSealSerial: cleanSeal,
          weighedPackageGrams: grams,
          packingMediaR2Key: cleanKey,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to attach dispatch proof.");
        return;
      }
      setMsg("Tamper-seal dispatch proof attached and shipment is ready to manifest.");
      setProofKey("");
      await load({ silent: true });
    } finally {
      setBusy(false);
    }
  }

  async function manifestShipment(shipmentId: string) {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/admin/api/admin/shipments/${encodeURIComponent(shipmentId)}/manifest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to manifest shipment.");
        return;
      }
      setMsg("Shipment manifested and marked ready for courier pickup.");
      await load({ silent: true });
    } finally {
      setBusy(false);
    }
  }

  async function viewInvoice() {
    setErr("");
    const res = await fetch(`/admin/api/admin/orders/${encodeURIComponent(orderId)}/invoice`, { cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? "Failed to verify archived invoice.");
      return;
    }
    setInvoice(body);
  }

  if (loading) return <p style={{ fontSize: 13, color: "var(--admin-ink-subtle)" }}>Loading order...</p>;
  if (!data) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <p style={{ color: "var(--admin-danger-ink)" }}>{err || "Order not found."}</p>
        <Link href="/orders" className="admin-btn-outline" style={{ width: "fit-content", display: "inline-flex", alignItems: "center", textDecoration: "none" }}>
          ← Back to Orders
        </Link>
      </div>
    );
  }

  const { order, shipment, returns, cancellationRequests, refunds } = data;
  const st = order.fulfillmentStatus;
  const allowedNext: Array<"PACKED" | "SHIPPED" | "DELIVERED" | "CANCELLED"> =
    st === "CONFIRMED"
      ? ["PACKED", "CANCELLED"]
      : st === "PACKED"
        ? ["SHIPPED", "CANCELLED"]
        : st === "SHIPPED"
          ? ["DELIVERED"]
          : [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <Link href="/orders" style={{ fontSize: 12, color: "var(--admin-ink-subtle)", textDecoration: "none" }}>
            ← Back to Orders
          </Link>
          <h1 style={{ margin: "6px 0 4px", fontSize: 24, fontWeight: 600 }}>
            Order {order.orderNumber}
          </h1>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span className="admin-badge">{order.channel}</span>
            <span className="admin-badge admin-badge-ok">{order.paymentStatus}</span>
            <span className="admin-badge admin-badge-warn">{order.fulfillmentStatus}</span>
            <span style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>Invoice: {order.gstInvoiceNumber}</span>
          </div>
        </div>
        <button type="button" className="admin-btn-outline" onClick={() => void viewInvoice()}>
          Verify WORM GST Invoice
        </button>
      </div>

      <InfoBar
        title="Full Audit-Protected Order Lifecycle"
        description="Every silver invoice is cryptographically sealed in Cloudflare R2 Archive Vault with a SHA-256 hash. Transitions follow strict e-commerce state guards (Confirmed → Packed → Shipped → Delivered)."
        affects={["R2 Archive Vault", "Audit Hash Chain", "Courier Manifest"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      {/* Inline Customer Cancellation Requests */}
      {cancellationRequests.length > 0 ? (
        <section className="admin-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Customer Cancellation Requests</h2>
          {cancellationRequests.map((cr) => (
            <div
              key={cr.id}
              style={{
                padding: 12,
                borderRadius: 8,
                border: "1px solid var(--admin-border)",
                background: cr.status === "PENDING" ? "var(--admin-warn-bg)" : "var(--admin-bg)",
                display: "flex",
                flexDirection: "column",
                gap: 8,
                fontSize: 13,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <span className={cr.status === "APPROVED" ? "admin-badge admin-badge-ok" : cr.status === "REJECTED" ? "admin-badge admin-badge-danger" : "admin-badge admin-badge-warn"}>
                  {cr.status}
                </span>
                <span style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
                  {new Date(cr.created_at_ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                </span>
              </div>
              <div><strong>Reason:</strong> {cr.reason}</div>
              {cr.admin_message ? (
                <div><strong>Message sent:</strong> {cr.admin_message}</div>
              ) : null}
              {cr.status === "PENDING" ? (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    className="admin-input"
                    style={{ flex: "1 1 240px", height: 34 }}
                    placeholder="Message visible to customer..."
                    value={cancelReply[cr.id] ?? ""}
                    onChange={(e) => setCancelReply((prev) => ({ ...prev, [cr.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    className="admin-btn-primary"
                    style={{ height: 34 }}
                    onClick={() => void decideCancel(cr, "APPROVE")}
                  >
                    Approve &amp; Cancel Order
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="admin-btn-outline"
                    style={{ height: 34 }}
                    onClick={() => void decideCancel(cr, "REJECT")}
                  >
                    Reject
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </section>
      ) : null}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
        <section className="admin-card" style={{ padding: 18 }}>
          <h2 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-muted)" }}>
            Customer &amp; Compliance
          </h2>
          {order.shippingAddress ? (
            <div style={{ fontSize: 13, lineHeight: 1.6 }}>
              <div><strong>{order.shippingAddress.recipientName}</strong></div>
              <div>{order.shippingAddress.line1}</div>
              <div>PIN: {order.shippingAddress.pincode} · State: {order.placeOfSupplyStateCode}</div>
              <div>Phone: {order.shippingAddress.recipientPhone}</div>
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>Walk-in / POS handover order</p>
          )}
          <div style={{ marginTop: 10, fontSize: 12, color: "var(--admin-ink-subtle)" }}>
            Seller GSTIN: {order.sellerGstin} {order.maskedKycPan ? `· PAN: ${order.maskedKycPan}` : ""}
          </div>
        </section>

        <section className="admin-card" style={{ padding: 18 }}>
          <h2 style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-muted)" }}>
            Frozen GST Breakdown
          </h2>
          <dl style={{ margin: 0, fontSize: 13, display: "grid", gridTemplateColumns: "1fr auto", gap: "6px 12px" }} className="admin-tabular">
            <dt>Subtotal</dt><dd style={{ margin: 0 }}>{formatInrPaise(order.subtotal.amountMinor)}</dd>
            <dt>Discount</dt><dd style={{ margin: 0 }}>-{formatInrPaise(order.discountTotal.amountMinor)}</dd>
            <dt>Insured Shipping</dt><dd style={{ margin: 0 }}>{formatInrPaise(order.shippingFee.amountMinor)}</dd>
            <dt>CGST / SGST / IGST</dt>
            <dd style={{ margin: 0 }}>
              {formatInrPaise(order.cgstTotal.amountMinor)} / {formatInrPaise(order.sgstTotal.amountMinor)} / {formatInrPaise(order.igstTotal.amountMinor)}
            </dd>
            <dt><strong>Grand Total</strong></dt>
            <dd style={{ margin: 0 }}><strong>{formatInrPaise(order.grandTotal.amountMinor)}</strong></dd>
          </dl>
        </section>

        <section className="admin-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 13, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-muted)" }}>
            Status Controls{" "}
            <InfoTip text="Updates order fulfilment status in D1 with strict state-machine validation and logs the staff actor in the audit chain." />
          </h2>
          {allowedNext.length > 0 ? (
            <>
              <input
                placeholder="Optional note (reason / packing ref)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="admin-input"
              />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {allowedNext.map((next) => (
                  <button
                    key={next}
                    type="button"
                    disabled={busy}
                    className={next === "CANCELLED" ? "admin-btn-outline" : "admin-btn-primary"}
                    onClick={() => void transitionStatus(next)}
                  >
                    Mark {next}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--admin-ink-subtle)" }}>
              Order is in terminal state <strong>{st}</strong>. No further status transitions allowed.
            </p>
          )}
        </section>
      </div>

      {/* Insured Shipment Workflow (Fixed: collects tamperSealSerial, weighedPackageGrams, packingMediaR2Key) */}
      <section className="admin-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          Insured Shipment Workflow{" "}
          <InfoTip text="Step 1 creates the routed carrier shipment. Step 2 records tamper-seal serial, package weight (g), and packing photo in R2. Step 3 manifests the parcel for pickup." />
        </h2>
        {!shipment ? (
          <button
            type="button"
            disabled={busy || order.channel !== "ONLINE" || st === "CANCELLED"}
            className="admin-btn-primary"
            style={{ width: "fit-content" }}
            onClick={() => void createShipment()}
          >
            1. Create Insured Shipment
          </button>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: 13 }}>
            <div>
              Carrier: <strong>{shipment.carrier_code}</strong> · Status:{" "}
              <span className="admin-badge admin-badge-warn">{shipment.status}</span>
              {shipment.awb_number ? ` · AWB: ${shipment.awb_number}` : ""}
              {shipment.tamper_seal_serial ? ` · Seal: ${shipment.tamper_seal_serial}` : ""}
              {shipment.weighed_package_grams ? ` · Weight: ${shipment.weighed_package_grams} g` : ""}
              {shipment.dispatch_proof_r2_key ? ` · Proof: ${shipment.dispatch_proof_r2_key}` : ""}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Tamper Seal Serial</span>
                <input
                  placeholder="SEAL-2026-0001"
                  value={sealSerial}
                  onChange={(e) => setSealSerial(e.target.value)}
                  className="admin-input"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Weighed Package (grams)</span>
                <input
                  type="number"
                  min={1}
                  placeholder="120"
                  value={weightGrams}
                  onChange={(e) => setWeightGrams(e.target.value)}
                  className="admin-input"
                />
              </label>
            </div>
            <ImageInput
              compact
              label="Dispatch Seal Proof (Path or Upload Photo)"
              value={proofKey}
              purpose="DISPATCH_PROOF"
              placeholder="dispatch/seal-proof-key.jpg or upload photo"
              onChange={setProofKey}
              onUploaded={() =>
                setMsg("Dispatch proof uploaded to R2. Click '2. Attach Dispatch Proof' to link it.")
              }
            />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={busy}
                className="admin-btn-outline"
                onClick={() => void attachProof(shipment.id)}
              >
                2. Attach Dispatch Proof
              </button>
              <button
                type="button"
                disabled={busy}
                className="admin-btn-primary"
                onClick={() => void manifestShipment(shipment.id)}
              >
                3. Manifest Shipment
              </button>
            </div>
          </div>
        )}
      </section>

      <DataTable
        headers={["Item", "Purity / HSN", "Qty", "Gross / Less / Net Wt", "Silver Rate/g", "Making", "Stone", "GST", "Total"]}
        rows={order.lines.map((l) => [
          l.titleSnapshot,
          `${l.purity} / ${l.hsnCode}`,
          String(l.quantity),
          `${formatWeightMg(l.unitWeight.grossMg)} / ${formatWeightMg(l.unitWeight.lessMg)} / ${formatWeightMg(l.unitWeight.netMg)}`,
          formatInrPaise(l.appliedRatePerGram.amountMinor),
          formatInrPaise(l.makingCharge.amountMinor),
          formatInrPaise(l.stoneCharge.amountMinor),
          formatInrPaise(l.tax.amountMinor),
          <strong key="t">{formatInrPaise(l.lineTotal.amountMinor)}</strong>,
        ])}
      />

      {returns.length > 0 || refunds.length > 0 ? (
        <section className="admin-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Linked Returns &amp; Refunds</h2>
          {returns.map((r) => (
            <div key={r.id} style={{ fontSize: 13 }}>
              Return <code>{r.id.slice(0, 16)}</code> · Qty {r.quantity} · {r.reason_code} ·{" "}
              <span className="admin-badge admin-badge-warn">{r.approval_status}</span>{" "}
              <span className="admin-badge">{r.status}</span>
              {r.admin_message ? ` — "${r.admin_message}"` : ""}
            </div>
          ))}
          {refunds.map((rf) => (
            <div key={rf.id} style={{ fontSize: 13 }}>
              Refund <code>{rf.credit_note_number}</code> · {formatInrPaise(rf.amount_paise)} ·{" "}
              <span className="admin-badge admin-badge-ok">{rf.status}</span>
            </div>
          ))}
          <Link href="/returns" style={{ fontSize: 13, marginTop: 4 }}>
            Manage in Returns &amp; Refunds →
          </Link>
        </section>
      ) : null}

      {invoice ? (
        <section className="admin-card" style={{ padding: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Verified WORM GST Invoice Packet (SHA-256 Checked)</h2>
            <button type="button" className="admin-btn-outline" onClick={() => setInvoice(null)}>Close</button>
          </div>
          <pre style={{ margin: 0, fontSize: 11.5, background: "#f4f4f5", padding: 12, borderRadius: 6, overflowX: "auto" }}>
            {JSON.stringify(invoice, null, 2)}
          </pre>
        </section>
      ) : null}
    </div>
  );
}
