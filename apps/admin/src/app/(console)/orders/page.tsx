"use client";

import { useEffect, useState } from "react";
import type { OrderSummaryDto } from "@silver/api-contracts";
import { DataTable } from "../../../components/data-grid/data-table";
import { formatInrPaise } from "../../../lib/config/api";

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
  return "admin-badge";
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function load() {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/orders?limit=50", { cache: "no-store" });
      const data = (await res.json()) as {
        items?: OrderSummaryDto[];
        error?: { message?: string };
      };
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

  async function handleCreateShipment(orderId: string) {
    setBusyOrderId(orderId);
    setMessage("");
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/shipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = (await res.json()) as {
        id?: string;
        carrier?: string;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(data.error?.message ?? "Failed to create shipment.");
        return;
      }
      setMessage(
        `Shipment ${data.id ?? ""} created${data.carrier ? ` via ${data.carrier}` : ""}.`
      );
      await load();
    } finally {
      setBusyOrderId(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em" }}>
            Orders &amp; Dispatch
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Review GST invoices, payment status, and create insured shipments directly from D1.
          </p>
        </div>
        <button type="button" className="admin-btn-outline" onClick={() => void load()}>
          Refresh
        </button>
      </div>

      {message ? (
        <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{message}</p>
      ) : null}
      {errorMsg ? (
        <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>
          {errorMsg}
        </p>
      ) : null}

      {loading ? (
        <p style={{ fontSize: 13, color: "var(--admin-ink-subtle)" }}>Loading orders...</p>
      ) : (
        <DataTable
          headers={[
            "Order #",
            "GST Invoice",
            "Channel",
            "Items",
            "Total (INR)",
            "Payment",
            "Fulfilment",
            "Created",
            "Action",
          ]}
          emptyText="No orders have been placed yet."
          rows={orders.map((order) => {
            const canShip =
              (order.paymentStatus === "PAID" ||
                order.paymentStatus === "PENDING") &&
              order.fulfillmentStatus === "CONFIRMED" &&
              order.channel === "ONLINE";
            return [
              <strong key="num" style={{ fontWeight: 600 }}>{order.orderNumber}</strong>,
              order.gstInvoiceNumber,
              <span key="ch" className="admin-badge">{order.channel}</span>,
              String(order.itemCount),
              <strong key="tot" style={{ fontWeight: 600 }}>
                {formatInrPaise(order.grandTotal.amountMinor)}
              </strong>,
              <span key="pay" className={paymentBadgeClass(order.paymentStatus)}>
                {order.paymentStatus}
              </span>,
              <span key="ful" className={fulfillmentBadgeClass(order.fulfillmentStatus)}>
                {order.fulfillmentStatus}
              </span>,
              new Date(order.createdAt).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              }),
              canShip ? (
                <button
                  key="act"
                  type="button"
                  className="admin-btn-outline"
                  disabled={busyOrderId === order.id}
                  onClick={() => void handleCreateShipment(order.id)}
                >
                  {busyOrderId === order.id ? "Creating..." : "Create Shipment"}
                </button>
              ) : (
                <span key="act" style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>
                  —
                </span>
              ),
            ];
          })}
        />
      )}
    </div>
  );
}
