"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ImageInput } from "../../../components/ui/image-input";
import { InfoBar } from "../../../components/ui/info-bar";
import { formatInrPaise } from "../../../lib/config/api";
import type { AdminCancellationRequestRow } from "../../orders/types";
import type { AdminReturnRow } from "../types";

const POLL_INTERVAL_MS = 15_000;

function formatIstTime(ms: number | null): string {
  if (ms === null) return "—";
  return new Date(ms).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function statusBadge(status: string): string {
  if (status === "QC_APPROVED_RESTOCKED" || status === "APPROVED") {
    return "admin-badge admin-badge-ok";
  }
  if (status === "QC_REJECTED" || status === "REJECTED") {
    return "admin-badge admin-badge-danger";
  }
  return "admin-badge admin-badge-warn";
}

export function ReturnsManager() {
  const [tab, setTab] = useState<"returns" | "cancellations">("returns");
  const [returns, setReturns] = useState<AdminReturnRow[]>([]);
  const [cancelRequests, setCancelRequests] = useState<AdminCancellationRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSyncMs, setLastSyncMs] = useState<number | null>(null);

  const [unboxingKey, setUnboxingKey] = useState("");
  const [inspectedGrams, setInspectedGrams] = useState("10.0");
  const [adminMessages, setAdminMessages] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setRefreshing(true);
    try {
      const [rRes, cRes] = await Promise.all([
        fetch("/admin/api/admin/returns", { cache: "no-store" }),
        fetch("/admin/api/admin/orders/cancellation-requests", { cache: "no-store" }),
      ]);
      if (rRes.ok) {
        const data = (await rRes.json().catch(() => ({}))) as { items?: AdminReturnRow[] };
        setReturns(data.items ?? []);
      } else if (!opts?.silent) {
        const data = (await rRes.json().catch(() => ({}))) as { error?: { message?: string } };
        setErr(data.error?.message ?? "Unable to load returns.");
      }
      if (cRes.ok) {
        const cData = (await cRes.json().catch(() => ({}))) as {
          items?: AdminCancellationRequestRow[];
        };
        setCancelRequests(cData.items ?? []);
      }
      setLastSyncMs(Date.now());
    } finally {
      setLoading(false);
      if (!opts?.silent) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void load({ silent: true });
    }, POLL_INTERVAL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") void load({ silent: true });
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [autoRefresh, load]);

  async function decideReturn(row: AdminReturnRow, decision: "APPROVE" | "REJECT") {
    setBusyId(row.id);
    setMsg("");
    setErr("");
    try {
      const adminMessage =
        adminMessages[row.id]?.trim() ||
        (decision === "APPROVE"
          ? "Your return request has been approved. Our team will arrange insured pickup / inspection shortly."
          : "Your return request could not be approved under our silver return policy.");
      const res = await fetch(
        `/admin/api/admin/returns/${encodeURIComponent(row.id)}/decide`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, adminMessage }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to update return request.");
        return;
      }
      setMsg(
        decision === "APPROVE"
          ? `Approved return for Order ${row.order_number ?? row.order_id} and sent message to customer.`
          : `Declined return for Order ${row.order_number ?? row.order_id} and sent message to customer.`
      );
      await load({ silent: true });
    } finally {
      setBusyId(null);
    }
  }

  async function receiveQuarantine(row: AdminReturnRow) {
    const key = unboxingKey.trim();
    if (!key) {
      setErr("Upload an unboxing photo/video to R2 first before receiving into quarantine.");
      return;
    }
    const mg = Math.round((Number(inspectedGrams) || 0) * 1000);
    setBusyId(row.id);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(
        `/admin/api/admin/returns/${encodeURIComponent(row.id)}/receive-quarantine`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            unboxingMediaR2Key: key,
            ...(mg > 0 ? { inspectedGrossWeightMg: mg } : {}),
          }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to receive return into quarantine.");
        return;
      }
      setMsg("Return received into quarantine vault with unboxing proof.");
      await load({ silent: true });
    } finally {
      setBusyId(null);
    }
  }

  async function submitQc(row: AdminReturnRow, decision: "APPROVE_RESTOCK" | "REJECT") {
    const mg = Math.round((Number(inspectedGrams) || 0) * 1000);
    const adminMessage = adminMessages[row.id]?.trim() || undefined;
    setBusyId(row.id);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(
        `/admin/api/admin/returns/${encodeURIComponent(row.id)}/qc`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision,
            ...(mg > 0 ? { inspectedGrossWeightMg: mg } : {}),
            ...(adminMessage ? { adminMessage } : {}),
          }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to record QC decision.");
        return;
      }
      setMsg(`QC recorded: ${decision}.`);
      await load({ silent: true });
    } finally {
      setBusyId(null);
    }
  }

  async function issueRefund(row: AdminReturnRow) {
    setBusyId(row.id);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/admin/api/admin/refunds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          returnId: row.id,
          reason: adminMessages[row.id]?.trim() || undefined,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(
          body.error?.message ??
            "Refund failed (note: refunds > ₹10,000 require OWNER Maker-Checker step-up)."
        );
        return;
      }
      setMsg("Refund & GST credit note issued.");
      await load({ silent: true });
    } finally {
      setBusyId(null);
    }
  }

  async function decideCancel(
    cr: AdminCancellationRequestRow,
    decision: "APPROVE" | "REJECT"
  ) {
    if (
      decision === "APPROVE" &&
      !window.confirm(
        `Approve cancellation for Order ${cr.order_number ?? cr.order_id}? Order will be CANCELLED and stock restored.`
      )
    ) {
      return;
    }
    setBusyId(cr.id);
    setMsg("");
    setErr("");
    try {
      const adminMessage =
        adminMessages[cr.id]?.trim() ||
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
          ? `Approved cancellation for ${cr.order_number ?? cr.order_id}.`
          : `Rejected cancellation for ${cr.order_number ?? cr.order_id}.`
      );
      await load({ silent: true });
    } finally {
      setBusyId(null);
    }
  }

  const pendingReturnsCount = returns.filter((r) => r.status === "REQUESTED").length;
  const inTransitCount = returns.filter((r) => r.status === "IN_TRANSIT").length;
  const quarantineCount = returns.filter((r) => r.status === "RETURNED_QUARANTINE").length;
  const approvedQcCount = returns.filter((r) => r.status === "QC_APPROVED_RESTOCKED").length;
  const pendingCancelsCount = cancelRequests.filter((c) => c.status === "PENDING").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Returns, Cancellations &amp; Refunds</h1>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "3px 9px",
                borderRadius: 999,
                fontSize: 10.5,
                fontWeight: 600,
                letterSpacing: "0.06em",
                background: autoRefresh ? "var(--admin-success-bg)" : "var(--admin-surface-muted)",
                color: autoRefresh ? "var(--admin-success-ink)" : "var(--admin-ink-subtle)",
                border: `1px solid ${autoRefresh ? "var(--admin-success-border)" : "var(--admin-border)"}`,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: autoRefresh ? "#10b981" : "#a1a1aa",
                  display: "inline-block",
                }}
              />
              {autoRefresh ? "LIVE" : "PAUSED"}
            </span>
          </div>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Review customer return &amp; cancellation requests with customer-visible messages, Quarantine Unboxing → Purity QC → GST Credit Note &amp; Refund.
            {lastSyncMs !== null ? ` · Last synced ${formatIstTime(lastSyncMs)} IST` : ""}
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="admin-btn-outline"
            style={{ height: 34 }}
            onClick={() => setAutoRefresh((v) => !v)}
          >
            Auto-refresh: {autoRefresh ? "ON (15s)" : "OFF"}
          </button>
          <button
            type="button"
            className="admin-btn-outline"
            style={{ height: 34 }}
            disabled={refreshing}
            onClick={() => void load()}
          >
            {refreshing ? "Syncing..." : "Refresh Now"}
          </button>
        </div>
      </div>

      <InfoBar
        title="Silver Jewellery Return & Cancellation Security"
        description="Step 1: Approve or decline the customer's return request with a message (shown live on their order page). Step 2: Receive into Quarantine with unboxing media uploaded to private R2. Step 3: Record Purity/Weight QC. Step 4: Issue Refund & GST Credit Note."
        affects={["Customer Messages", "Quarantine Vault", "Refunds & Credit Notes"]}
      />

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <span className={pendingReturnsCount > 0 ? "admin-badge admin-badge-warn" : "admin-badge"}>
          Pending Return Approval: {pendingReturnsCount}
        </span>
        <span className="admin-badge">In Transit: {inTransitCount}</span>
        <span className={quarantineCount > 0 ? "admin-badge admin-badge-warn" : "admin-badge"}>
          In Quarantine: {quarantineCount}
        </span>
        <span className="admin-badge admin-badge-ok">QC Approved: {approvedQcCount}</span>
        <span className={pendingCancelsCount > 0 ? "admin-badge admin-badge-danger" : "admin-badge"}>
          Pending Cancellations: {pendingCancelsCount}
        </span>
      </div>

      {msg ? (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            background: "var(--admin-success-bg)",
            border: "1px solid var(--admin-success-border)",
            color: "var(--admin-success-ink)",
            fontSize: 12.5,
            fontWeight: 500,
          }}
        >
          {msg}
        </div>
      ) : null}
      {err ? (
        <div
          role="alert"
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            background: "var(--admin-danger-bg)",
            border: "1px solid var(--admin-danger-border)",
            color: "var(--admin-danger-ink)",
            fontSize: 12.5,
            fontWeight: 500,
          }}
        >
          {err}
        </div>
      ) : null}

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, borderBottom: "1px solid var(--admin-border)", paddingBottom: 10 }}>
        <button
          type="button"
          className={tab === "returns" ? "admin-btn-primary" : "admin-btn-outline"}
          style={{ height: 34 }}
          onClick={() => setTab("returns")}
        >
          Return Requests ({returns.length})
        </button>
        <button
          type="button"
          className={tab === "cancellations" ? "admin-btn-primary" : "admin-btn-outline"}
          style={{ height: 34 }}
          onClick={() => setTab("cancellations")}
        >
          Cancellation Requests ({cancelRequests.length})
        </button>
      </div>

      {tab === "returns" ? (
        <>
          <div className="admin-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <ImageInput
              compact
              label="Unboxing Proof for Quarantine Intake (Upload photo/video to R2)"
              value={unboxingKey}
              purpose="RETURN_UNBOXING"
              placeholder="returns/unboxing-proof.jpg or .mp4"
              onChange={setUnboxingKey}
              onUploaded={() =>
                setMsg("Unboxing proof uploaded to R2. Click 'Receive in Quarantine' on a return card below.")
              }
            />
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, maxWidth: 220 }}>
              <span>Inspected Gross Weight (g)</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={inspectedGrams}
                onChange={(e) => setInspectedGrams(e.target.value)}
                className="admin-input"
              />
            </label>
          </div>

          {loading ? (
            <p style={{ fontSize: 13, color: "var(--admin-ink-subtle)" }}>Loading returns...</p>
          ) : returns.length === 0 ? (
            <div className="admin-card" style={{ padding: 28, textAlign: "center", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
              No return requests yet.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {returns.map((r) => (
                <article
                  key={r.id}
                  className="admin-card"
                  style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <strong>
                        Order{" "}
                        <Link href={`/orders/${r.order_id}`} style={{ textDecoration: "underline" }}>
                          {r.order_number ?? r.order_id}
                        </Link>
                      </strong>
                      <span className={statusBadge(r.approval_status)}>
                        Approval: {r.approval_status}
                      </span>
                      <span className={statusBadge(r.status)}>{r.status}</span>
                      <span className="admin-badge">{r.return_channel}</span>
                    </div>
                    <span style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
                      {new Date(r.created_at_ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                    </span>
                  </div>

                  <div style={{ fontSize: 13 }}>
                    Item: <strong>{r.item_title ?? r.order_line_id}</strong> · Qty: {r.quantity} · Reason:{" "}
                    <strong>{r.reason_code}</strong>
                    {r.customer_note ? ` — "${r.customer_note}"` : ""}
                  </div>

                  {r.admin_message ? (
                    <div style={{ fontSize: 12.5, color: "var(--admin-ink-muted)" }}>
                      <strong>Message sent to customer:</strong> {r.admin_message}
                    </div>
                  ) : null}

                  {r.credit_note_number ? (
                    <div style={{ fontSize: 12.5, color: "var(--admin-success-ink)" }}>
                      <strong>Refund Issued:</strong>{" "}
                      {r.refund_amount_paise ? formatInrPaise(r.refund_amount_paise) : ""} · Credit Note{" "}
                      <code>{r.credit_note_number}</code> ({r.refund_status})
                    </div>
                  ) : null}

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <input
                      className="admin-input"
                      style={{ flex: "1 1 260px", height: 34 }}
                      placeholder="Message visible to customer (approval / QC note)..."
                      value={adminMessages[r.id] ?? ""}
                      onChange={(e) =>
                        setAdminMessages((prev) => ({ ...prev, [r.id]: e.target.value }))
                      }
                    />
                    {r.status === "REQUESTED" ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          className="admin-btn-primary"
                          style={{ height: 34 }}
                          onClick={() => void decideReturn(r, "APPROVE")}
                        >
                          Approve Return
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          className="admin-btn-outline"
                          style={{ height: 34 }}
                          onClick={() => void decideReturn(r, "REJECT")}
                        >
                          Reject
                        </button>
                      </>
                    ) : null}
                    {(r.status === "REQUESTED" || r.status === "IN_TRANSIT") ? (
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        className="admin-btn-outline"
                        style={{ height: 34 }}
                        onClick={() => void receiveQuarantine(r)}
                      >
                        Receive in Quarantine
                      </button>
                    ) : null}
                    {r.status === "RETURNED_QUARANTINE" ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          className="admin-btn-primary"
                          style={{ height: 34 }}
                          onClick={() => void submitQc(r, "APPROVE_RESTOCK")}
                        >
                          QC Approve &amp; Restock
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          className="admin-btn-outline"
                          style={{ height: 34 }}
                          onClick={() => void submitQc(r, "REJECT")}
                        >
                          QC Reject
                        </button>
                      </>
                    ) : null}
                    {(r.status === "RETURNED_QUARANTINE" || r.status === "QC_APPROVED_RESTOCKED") &&
                    !r.refund_id ? (
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        className="admin-btn-primary"
                        style={{ height: 34 }}
                        onClick={() => void issueRefund(r)}
                      >
                        Issue Refund &amp; Credit Note
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {cancelRequests.length === 0 ? (
            <div className="admin-card" style={{ padding: 28, textAlign: "center", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
              No cancellation requests yet.
            </div>
          ) : (
            cancelRequests.map((cr) => (
              <article
                key={cr.id}
                className="admin-card"
                style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <Link href={`/orders/${cr.order_id}`} style={{ fontWeight: 600, textDecoration: "underline" }}>
                      Order {cr.order_number ?? cr.order_id}
                    </Link>
                    {cr.grand_total_paise ? (
                      <span>{formatInrPaise(cr.grand_total_paise)}</span>
                    ) : null}
                    <span className={statusBadge(cr.status)}>{cr.status}</span>
                  </div>
                  <span style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
                    {new Date(cr.created_at_ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                  </span>
                </div>
                <div style={{ fontSize: 13 }}>
                  <strong>Customer reason:</strong> {cr.reason}
                </div>
                {cr.admin_message ? (
                  <div style={{ fontSize: 12.5, color: "var(--admin-ink-muted)" }}>
                    <strong>Message sent:</strong> {cr.admin_message}
                  </div>
                ) : null}
                {cr.status === "PENDING" ? (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <input
                      className="admin-input"
                      style={{ flex: "1 1 260px", height: 34 }}
                      placeholder="Message visible to customer..."
                      value={adminMessages[cr.id] ?? ""}
                      onChange={(e) =>
                        setAdminMessages((prev) => ({ ...prev, [cr.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      disabled={busyId === cr.id}
                      className="admin-btn-primary"
                      style={{ height: 34 }}
                      onClick={() => void decideCancel(cr, "APPROVE")}
                    >
                      Approve &amp; Cancel Order
                    </button>
                    <button
                      type="button"
                      disabled={busyId === cr.id}
                      className="admin-btn-outline"
                      style={{ height: 34 }}
                      onClick={() => void decideCancel(cr, "REJECT")}
                    >
                      Reject
                    </button>
                  </div>
                ) : null}
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
