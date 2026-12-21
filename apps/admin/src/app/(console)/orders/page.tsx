"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { OrderSummaryDto } from "@silver/api-contracts";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar } from "../../../components/ui/info-bar";
import { formatInrPaise } from "../../../lib/config/api";

function paymentBadgeClass(status: string): string {
  if (status === "PAID") return "admin-badge admin-badge-ok";
  if (status === "PENDING" || status === "PARTIALLY_REFUNDED") return "admin-badge admin-badge-warn";
  return "admin-badge admin-badge-danger";
}

function fulfillmentBadgeClass(status: string): string {
  if (status === "DELIVERED" || status === "SHIPPED" || status === "POS_HANDOVER") return "admin-badge admin-badge-ok";
  if (status === "CONFIRMED" || status === "PACKED") return "admin-badge admin-badge-warn";
  return "admin-badge";
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [errorMsg, setErrorMsg] = useState("");

  async function load() {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/admin/api/admin/orders?limit=50", { cache: "no-store" });
      const data = (await res.json()) as { items?: OrderSummaryDto[]; error?: { message?: string } };
      if (!res.ok) {
        setErrorMsg(data.error?.message ?? "Unable to load orders.");
        return;
      }
      setOrders(data.items ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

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

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em" }}>
            Orders &amp; Dispatch
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Full lifecycle management across online and POS orders with GST invoices and courier dispatch.
          </p>
        </div>
        <button type="button" className="admin-btn-outline" onClick={() => void load()}>
          Refresh
        </button>
      </div>

      <InfoBar
        title="Order State Rules & Edge-Case Protection"
        description="Click any order to open full details, inspect its immutable WORM GST invoice, attach tamper-seal dispatch proof, create/manifest shipments, or transition status. Status moves are strictly guarded (for example, shipped orders cannot be cancelled—use Returns instead)."
        affects={["Inventory Reservations", "GST Invoice Vault", "Insured Dispatch"]}
      />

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

      {errorMsg ? (
        <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{errorMsg}</p>
      ) : null}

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
            <Link key="o" href={`/orders/${order.id}`} className="admin-btn-outline" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none", height: 30 }}>
              Manage
            </Link>,
          ])}
        />
      )}
    </div>
  );
}
