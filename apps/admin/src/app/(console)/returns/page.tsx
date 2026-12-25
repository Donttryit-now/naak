"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DataTable } from "../../../components/data-grid/data-table";
import { ImageInput } from "../../../components/ui/image-input";
import { InfoBar } from "../../../components/ui/info-bar";

interface ReturnRow {
  id: string;
  order_id: string;
  order_number: string | null;
  gst_invoice_number: string | null;
  return_channel: string;
  reason_code: string;
  status: string;
  unboxing_video_r2_key: string | null;
  qc_notes: string | null;
  created_at_ms: number;
}

export default function AdminReturnsPage() {
  const [items, setItems] = useState<ReturnRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [unboxingKey, setUnboxingKey] = useState("");
  const [qcNotes, setQcNotes] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/admin/api/admin/returns", { cache: "no-store" });
      const data = (await res.json()) as { items?: ReturnRow[]; error?: { message?: string } };
      if (!res.ok) {
        setErr(data.error?.message ?? "Unable to load returns.");
        return;
      }
      setItems(data.items ?? []);
      if (data.items?.[0] && !selectedId) setSelectedId(data.items[0].id);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function receiveQuarantine(returnId: string) {
    setMsg("");
    setErr("");
    const res = await fetch(`/admin/api/admin/returns/${encodeURIComponent(returnId)}/receive-quarantine`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        unboxingVideoR2Key: unboxingKey.trim() || `returns/${returnId}-unboxing.mp4`,
        measuredGrossWeightMg: 10000,
      }),
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? "Failed to move return into quarantine.");
      return;
    }
    setMsg("Return received into quarantine vault.");
    await load();
  }

  async function submitQc(returnId: string, decision: "APPROVED_RESTOCK" | "REJECTED") {
    setMsg("");
    setErr("");
    const res = await fetch(`/admin/api/admin/returns/${encodeURIComponent(returnId)}/qc`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, qcNotes: qcNotes.trim() || "Verified silver purity and seal" }),
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? "Failed to record QC decision.");
      return;
    }
    setMsg(`QC recorded: ${decision}.`);
    await load();
  }

  async function issueRefund(returnId: string) {
    setMsg("");
    setErr("");
    const res = await fetch("/admin/api/admin/refunds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnId }),
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? "Refund failed (note: refunds > ₹10,000 require Maker-Checker approval).");
      return;
    }
    setMsg("Refund & GST credit note issued.");
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Returns &amp; Refunds</h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Silver-safe return verification: Quarantine Unboxing → Purity QC → GST Credit Note &amp; Refund.
        </p>
      </div>

      <InfoBar
        title="Silver Jewellery Return Security"
        description="Every returned silver item enters Quarantine first (unboxing video logged in private R2). Only after Purity/Weight QC approval can you restock the item or issue a proportional Cashfree refund and GST Credit Note. Refunds over ₹10,000 enforce Maker-Checker approval."
        affects={["Quarantine Vault", "Restockable Inventory", "Cashfree Refunds & Credit Notes"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      <div className="admin-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
        <ImageInput
          compact
          label="Unboxing Proof (Path/R2 key for video or upload photo from device)"
          value={unboxingKey}
          purpose="RETURN_UNBOXING"
          placeholder="returns/unboxing-proof.jpg or .mp4"
          onChange={setUnboxingKey}
          onUploaded={() =>
            setMsg("Unboxing proof uploaded to R2. Click 'Quarantine' on a return row to attach it.")
          }
        />
        <input
          placeholder="QC notes (purity/weight check)"
          value={qcNotes}
          onChange={(e) => setQcNotes(e.target.value)}
          className="admin-input"
          style={{ maxWidth: 480 }}
        />
      </div>

      {loading ? (
        <p style={{ fontSize: 13, color: "var(--admin-ink-subtle)" }}>Loading returns...</p>
      ) : (
        <DataTable
          headers={["Return ID", "Order #", "Channel", "Reason", "Status", "Actions"]}
          emptyText="No return requests yet."
          rows={items.map((r) => [
            r.id.slice(0, 16),
            r.order_number ? (
              <Link key="o" href={`/orders/${r.order_id}`} style={{ textDecoration: "underline", fontWeight: 600 }}>
                {r.order_number}
              </Link>
            ) : (
              r.order_id
            ),
            r.return_channel,
            r.reason_code,
            <span key="s" className="admin-badge admin-badge-warn">{r.status}</span>,
            <div key="a" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button type="button" className="admin-btn-outline" style={{ height: 28 }} onClick={() => void receiveQuarantine(r.id)}>
                Quarantine
              </button>
              <button type="button" className="admin-btn-outline" style={{ height: 28 }} onClick={() => void submitQc(r.id, "APPROVED_RESTOCK")}>
                QC Pass
              </button>
              <button type="button" className="admin-btn-outline" style={{ height: 28 }} onClick={() => void submitQc(r.id, "REJECTED")}>
                QC Reject
              </button>
              <button type="button" className="admin-btn-primary" style={{ height: 28 }} onClick={() => void issueRefund(r.id)}>
                Refund
              </button>
            </div>,
          ])}
        />
      )}
    </div>
  );
}
