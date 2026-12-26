"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { OrderSummaryDto } from "@silver/api-contracts";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar } from "../../../components/ui/info-bar";
import { formatInrPaise } from "../../../lib/config/api";
import type { AdminCancellationRequestRow } from "../types";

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

function paymentBadgeClass(status: string): string {
  if (status === "PAID") return "admin-badge admin-badge-ok";
  if (status === "PENDING" || status === "PARTIALLY_REFUNDED") {
    return "admin-badge admin-badge-warn";
  }
  return "admin-badge admin-badge-danger";
}

function fulfillmentBadgeClass(status: string): string {
  if (status === "DELIVERED" || status === "SHIPPED" || status === "POS_HANDOVER") {
    return "admin-badge admin-badge-ok";
  }
  if (status === "CONFIRMED" || status === "PACKED") {
    return "admin-badge admin-badge-warn";
  }
  if (status === "CANCELLED" || status === "RETURNED") {
    return "admin-badge admin-badge-danger";
  }
  return "admin-badge";
}

export function OrdersManager() {
  const [orders, setOrders] = useState<OrderSummaryDto[]>([]);
  const [cancelRequests, setCancelRequests] = useState<AdminCancellationRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSyncMs, setLastSyncMs] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [msg, setMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Per-request admin message draft
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyReqId, setBusyReqId] = useState<string | null>(null);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setRefreshing(true);
    try {
      const [oRes, cRes] = await Promise.all([
        fetch("/admin/api/admin/orders?limit=50", { cache: "no-store" }),
        fetch("/admin/api/admin/orders/cancellation-requests?status=PENDING", {
          cache: "no-store",
        }),
      ]);
      const data = (await oRes.json().catch(() => ({}))) as {
        items?: OrderSummaryDto[];
        error?: { message?: string };
      };
      if (!oRes.ok) {
        if (!opts?.silent) {
          setErrorMsg(data.error?.message ?? "Unable to load orders.");
        }
        return;
      }
      setOrders(data.items ?? []);
      if (cRes.ok) {
        const cData = (await cRes.json().catch(() => ({}))) as {
          items?: AdminCancellationRequestRow[];
        };
        setCancelRequests(cData.items ?? []);
      }
      setLastSyncMs(Date.now());
      if (!opts?.silent) setErrorMsg("");
    } catch {
      if (!opts?.silent) setErrorMsg("Network error loading orders.");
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
      if (document.visibilityState === "visible") {
        void load({ silent: true });
      }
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

  async function decideCancel(
    reqRow: AdminCancellationRequestRow,
    decision: "APPROVE" | "REJECT"
  ) {
    if (
      decision === "APPROVE" &&
      !window.confirm(
        `Approve cancellation for Order ${reqRow.order_number ?? reqRow.order_id}? The order will be marked CANCELLED and inventory will be restored.`
      )
    ) {
      return;
    }
    setBusyReqId(reqRow.id);
    setMsg("");
    setErrorMsg("");
    try {
      const adminMessage =
        replyDrafts[reqRow.id]?.trim() ||
        (decision === "APPROVE"
          ? "Your cancellation request has been approved. If prepaid, your refund will be processed shortly."
          : "We could not cancel this order because it is already being processed.");
      const res = await fetch(
        `/admin/api/admin/orders/cancellation-requests/${encodeURIComponent(reqRow.id)}/decide`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, adminMessage }),
        }
      );
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "Failed to review cancellation request.");
        return;
      }
      setMsg(
        decision === "APPROVE"
          ? `Approved cancellation for ${reqRow.order_number ?? reqRow.order_id} and notified customer.`
          : `Declined cancellation for ${reqRow.order_number ?? reqRow.order_id} and notified customer.`
      );
      await load({ silent: true });
    } finally {
      setBusyReqId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "ALL" && o.fulfillmentStatus !== statusFilter) return false;
      if (channelFilter !== "ALL" && o.channel !== channelFilter) return false;
      if (
        q &&
        !o.orderNumber.toLowerCase().includes(q) &&
        !o.gstInvoiceNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, search, statusFilter, channelFilter]);

  const toPackOrShip = orders.filter(
    (o) => o.fulfillmentStatus === "CONFIRMED" || o.fulfillmentStatus === "PACKED"
  ).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em" }}>
              Orders &amp; Dispatch
            </h1>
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
            Full lifecycle management across online and POS orders, cancellation approvals, GST invoices, and courier dispatch.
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
        title="Order State Rules & Customer Requests"
        description="Approve or decline customer cancellation requests below with a message—customers see your message instantly on their order page. Approving a cancellation atomically cancels the order and restores inventory."
        affects={["Inventory Reservations", "GST Invoice Vault", "Customer Notifications"]}
      />

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <span className="admin-badge">Orders Loaded: {orders.length}</span>
        <span className={toPackOrShip > 0 ? "admin-badge admin-badge-warn" : "admin-badge"}>
          To Pack / Ship: {toPackOrShip}
        </span>
        <span
          className={
            cancelRequests.length > 0 ? "admin-badge admin-badge-danger" : "admin-badge admin-badge-ok"
          }
        >
          Pending Cancel Requests: {cancelRequests.length}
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
      {errorMsg ? (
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
          {errorMsg}
        </div>
      ) : null}

      {/* Pending Customer Cancellation Requests Queue */}
      {cancelRequests.length > 0 ? (
        <section
          className="admin-card"
          style={{
            padding: 18,
            borderColor: "var(--admin-warn-border)",
            background: "var(--admin-warn-bg)",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "var(--admin-warn-ink)" }}>
            Pending Cancellation Requests ({cancelRequests.length})
          </h2>
          {cancelRequests.map((cr) => (
            <div
              key={cr.id}
              style={{
                padding: 14,
                borderRadius: 8,
                background: "#ffffff",
                border: "1px solid var(--admin-border)",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, fontSize: 13 }}>
                <div>
                  <Link
                    href={`/orders/${encodeURIComponent(cr.order_id)}`}
                    style={{ fontWeight: 600, textDecoration: "underline" }}
                  >
                    Order {cr.order_number ?? cr.order_id}
                  </Link>{" "}
                  · {cr.grand_total_paise ? formatInrPaise(cr.grand_total_paise) : ""} ·{" "}
                  <span className="admin-badge admin-badge-warn">{cr.fulfillment_status}</span>
                </div>
                <span style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
                  {new Date(cr.created_at_ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: "var(--admin-ink-muted)" }}>
                <strong>Customer reason:</strong> {cr.reason}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <input
                  className="admin-input"
                  style={{ flex: "1 1 260px", height: 34 }}
                  placeholder="Message shown to customer after approval/rejection..."
                  value={replyDrafts[cr.id] ?? ""}
                  onChange={(e) =>
                    setReplyDrafts((prev) => ({ ...prev, [cr.id]: e.target.value }))
                  }
                />
                <button
                  type="button"
                  disabled={busyReqId === cr.id}
                  className="admin-btn-primary"
                  style={{ height: 34 }}
                  onClick={() => void decideCancel(cr, "APPROVE")}
                >
                  Approve &amp; Cancel Order
                </button>
                <button
                  type="button"
                  disabled={busyReqId === cr.id}
                  className="admin-btn-outline"
                  style={{ height: 34 }}
                  onClick={() => void decideCancel(cr, "REJECT")}
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </section>
      ) : null}

      <div className="admin-card" style={{ padding: 14, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <input
          placeholder="Search Order # or GST Invoice #"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="admin-input"
          style={{ flex: "1 1 220px" }}
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="admin-input">
          <option value="ALL">All Fulfilment Statuses</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="PACKED">PACKED</option>
          <option value="SHIPPED">SHIPPED</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="POS_HANDOVER">POS_HANDOVER</option>
          <option value="CANCELLED">CANCELLED</option>
          <option value="RETURNED">RETURNED</option>
        </select>
        <select value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)} className="admin-input">
          <option value="ALL">All Channels</option>
          <option value="ONLINE">ONLINE</option>
          <option value="POS">POS</option>
        </select>
      </div>

      {loading ? (
        <p style={{ fontSize: 13, color: "var(--admin-ink-subtle)" }}>Loading orders...</p>
      ) : (
        <DataTable
          headers={["Order #", "GST Invoice", "Channel", "Items", "Total (INR)", "Payment", "Fulfilment", "Date", "Open"]}
          emptyText="No matching orders found."
          rows={filtered.map((order) => [
            <Link key="n" href={`/orders/${order.id}`} style={{ fontWeight: 600, textDecoration: "underline" }}>
              {order.orderNumber}
            </Link>,
            order.gstInvoiceNumber,
            <span key="c" className="admin-badge">{order.channel}</span>,
            String(order.itemCount),
            <strong key="t">{formatInrPaise(order.grandTotal.amountMinor)}</strong>,
            <span key="p" className={paymentBadgeClass(order.paymentStatus)}>{order.paymentStatus}</span>,
            <span key="f" className={fulfillmentBadgeClass(order.fulfillmentStatus)}>{order.fulfillmentStatus}</span>,
            new Date(order.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
            <Link
              key="o"
              href={`/orders/${order.id}`}
              className="admin-btn-outline"
              style={{ display: "inline-flex", alignItems: "center", textDecoration: "none", height: 30 }}
            >
              Manage
            </Link>,
          ])}
        />
      )}
    </div>
  );
}
