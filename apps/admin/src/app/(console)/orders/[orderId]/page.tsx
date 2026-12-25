"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DataTable } from "../../../../components/data-grid/data-table";
import { ImageInput } from "../../../../components/ui/image-input";
import { InfoBar, InfoTip } from "../../../../components/ui/info-bar";
import { formatInrPaise, formatWeightMg } from "../../../../lib/config/api";

interface OrderDetailPayload {
  order: {
    id: string;
    orderNumber: string;
    channel: string;
    gstInvoiceNumber: string;
    sellerGstin: string;
    buyerGstin: string | null;
    maskedKycPan: string | null;
    placeOfSupplyStateCode: string;
    isInterState: boolean;
    subtotal: { amountMinor: number };
    discountTotal: { amountMinor: number };
    shippingFee: { amountMinor: number };
    cgstTotal: { amountMinor: number };
    sgstTotal: { amountMinor: number };
    igstTotal: { amountMinor: number };
    grandTotal: { amountMinor: number };
    paymentStatus: string;
    fulfillmentStatus: string;
    archiveSha256: string;
    shippingAddress: {
      recipientName: string;
      recipientPhone: string;
      line1: string;
      pincode: string;
    } | null;
    lines: Array<{
      id: string;
      titleSnapshot: string;
      purity: string;
      hsnCode: string;
      quantity: number;
      unitWeight: { grossMg: number; lessMg: number; netMg: number };
      appliedRatePerGram: { amountMinor: number };
      metalBase: { amountMinor: number };
      makingCharge: { amountMinor: number };
      stoneCharge: { amountMinor: number };
      tax: { amountMinor: number };
      lineTotal: { amountMinor: number };
    }>;
    payments: Array<{
      id: string;
      method: string;
      amount: { amountMinor: number };
      status: string;
      gatewayOrderId: string | null;
    }>;
    createdAt: string;
  };
  shipment: {
    id: string;
    carrier_code: string;
    awb_number: string | null;
    status: string;
    dispatch_proof_r2_key: string | null;
    tracking_url: string | null;
  } | null;
  returns: Array<Record<string, unknown>>;
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId ?? "";
  const [data, setData] = useState<OrderDetailPayload | null>(null);
  const [invoice, setInvoice] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [proofKey, setProofKey] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    if (!orderId) return;
    setLoading(true);
    setErr("");
    try {
      const res = await fetch(`/admin/api/admin/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" });
      const body = (await res.json()) as OrderDetailPayload & { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Order not found.");
        return;
      }
      setData(body);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [orderId]);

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
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Status transition rejected.");
        return;
      }
      setMsg(`Order transitioned to ${next}.`);
      setNote("");
      await load();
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
      const body = (await res.json()) as { carrier?: string; id?: string; error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to create shipment.");
        return;
      }
      setMsg(`Shipment ${body.id ?? ""} created.`);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function attachProof(shipmentId: string) {
    if (!proofKey.trim()) {
      setErr("Enter an uploaded dispatch proof R2 key.");
      return;
    }
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/admin/api/admin/shipments/${encodeURIComponent(shipmentId)}/dispatch-proof`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dispatchProofR2Key: proofKey.trim() }),
      });
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to attach dispatch proof.");
        return;
      }
      setMsg("Dispatch proof attached.");
      setProofKey("");
      await load();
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
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to manifest shipment.");
        return;
      }
      setMsg("Shipment manifested and marked ready for courier pickup.");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function viewInvoice() {
    setErr("");
    const res = await fetch(`/admin/api/admin/orders/${encodeURIComponent(orderId)}/invoice`, { cache: "no-store" });
    const body = (await res.json()) as Record<string, unknown> & { error?: { message?: string } };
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

  const { order, shipment, returns } = data;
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
        description="Every silver invoice is cryptographically sealed in Cloudflare R2 Archive Vault with a SHA-256 hash. Transitions follow strict e-commerce state guards (Confirmed → Packed → Shipped → Delivered). Shipped orders cannot be cancelled—process them under Returns & Refunds."
        affects={["R2 Archive Vault", "Audit Hash Chain", "Courier Manifest"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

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
            Status Controls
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

      <section className="admin-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
          Insured Shipment Workflow
          <InfoTip text="Step 1 creates the routed carrier shipment (BlueDart/BVC/Sequel247). Step 2 records tamper-seal packing proof in R2. Step 3 manifests the parcel for pickup." />
        </h2>
        {!shipment ? (
          <button
            type="button"
            disabled={busy || order.channel !== "ONLINE"}
            className="admin-btn-primary"
            style={{ width: "fit-content" }}
            onClick={() => void createShipment()}
          >
            1. Create Insured Shipment
          </button>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13 }}>
            <div>
              Carrier: <strong>{shipment.carrier_code}</strong> · Status: <span className="admin-badge admin-badge-warn">{shipment.status}</span>
              {shipment.awb_number ? ` · AWB: ${shipment.awb_number}` : ""}
              {shipment.dispatch_proof_r2_key ? ` · Proof: ${shipment.dispatch_proof_r2_key}` : ""}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
              <div style={{ flex: "1 1 320px", minWidth: 260 }}>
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
              </div>
              <button type="button" disabled={busy} className="admin-btn-outline" onClick={() => void attachProof(shipment.id)}>
                2. Attach Dispatch Proof
              </button>
              <button type="button" disabled={busy} className="admin-btn-primary" onClick={() => void manifestShipment(shipment.id)}>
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

      {returns.length > 0 ? (
        <section className="admin-card" style={{ padding: 18 }}>
          <h2 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 600 }}>Linked Returns</h2>
          <Link href="/returns" style={{ fontSize: 13 }}>Manage {returns.length} return(s) in Returns &amp; Refunds →</Link>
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
