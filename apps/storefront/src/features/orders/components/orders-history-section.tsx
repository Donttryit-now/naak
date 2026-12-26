"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { OrderSummaryDto } from "@silver/api-contracts";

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

function statusPillStyle(status: string): React.CSSProperties {
  if (status === "DELIVERED" || status === "PAID" || status === "POS_HANDOVER") {
    return {
      background: "#ecfdf5",
      color: "#065f46",
      border: "1px solid #a7f3d0",
    };
  }
  if (status === "CANCELLED" || status === "FAILED" || status === "RETURNED") {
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

export function OrdersHistorySection() {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<OrderSummaryDto[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/storefront/orders", {
          cache: "no-store",
        });
        if (!res.ok) {
          if (active) {
            setErrorMsg(
              res.status === 401
                ? "Please sign in to view your orders."
                : "Unable to load orders."
            );
          }
          return;
        }
        const data = (await res.json()) as { items?: OrderSummaryDto[] };
        if (active) {
          setOrders(data.items ?? []);
        }
      } catch {
        if (active) setErrorMsg("Network error loading orders.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <p style={{ fontSize: 14, color: "var(--color-text-muted)" }}>
        Loading orders...
      </p>
    );
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: 24,
        }}
      >
        <h1 style={{ margin: 0, fontSize: 32, fontWeight: 400 }}>My Orders</h1>
        <Link
          href="/account"
          style={{ fontSize: 13, color: "var(--color-text-primary)" }}
        >
          Back to Account
        </Link>
      </div>

      {errorMsg ? (
        <p style={{ color: "#b91c1c", fontSize: 14 }}>{errorMsg}</p>
      ) : null}

      {!errorMsg && orders.length === 0 ? (
        <div
          style={{
            border: "1px solid var(--color-border-subtle)",
            padding: 32,
          }}
        >
          <p style={{ margin: "0 0 16px", fontSize: 15 }}>
            You haven&apos;t placed any orders yet.
          </p>
          <Link
            href="/collections/all"
            style={{
              display: "inline-flex",
              alignItems: "center",
              height: 42,
              padding: "0 20px",
              border: "1px solid var(--color-text-primary)",
              color: "var(--color-text-primary)",
              textDecoration: "none",
              fontSize: 14,
            }}
          >
            Explore Collection
          </Link>
        </div>
      ) : null}

      {orders.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/account/orders/${encodeURIComponent(order.id)}`}
              style={{
                border: "1px solid var(--color-border-subtle)",
                padding: 20,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 16,
                textDecoration: "none",
                color: "inherit",
                transition: "border-color 120ms ease",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <p style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>
                  Order #{order.orderNumber}
                </p>
                <p style={{ margin: 0, fontSize: 13, color: "var(--color-text-muted)" }}>
                  GST Invoice: {order.gstInvoiceNumber} · {order.itemCount}{" "}
                  {order.itemCount === 1 ? "item" : "items"}
                </p>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: "2px 8px",
                      borderRadius: 999,
                      ...statusPillStyle(order.paymentStatus),
                    }}
                  >
                    Payment: {order.paymentStatus}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: "2px 8px",
                      borderRadius: 999,
                      ...statusPillStyle(order.fulfillmentStatus),
                    }}
                  >
                    {order.fulfillmentStatus}
                  </span>
                </div>
              </div>
              <div style={{ textAlign: "right", display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
                <p style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>
                  {formatInrPaise(order.grandTotal.amountMinor)}
                </p>
                <p style={{ margin: 0, fontSize: 12, color: "var(--color-text-muted)" }}>
                  {new Date(order.createdAt).toLocaleDateString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                <span
                  style={{
                    marginTop: 4,
                    fontSize: 12.5,
                    fontWeight: 500,
                    textDecoration: "underline",
                  }}
                >
                  View Details &amp; Requests →
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
