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
            <article
              key={order.id}
              style={{
                border: "1px solid var(--color-border-subtle)",
                padding: 20,
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 16,
              }}
            >
              <div>
                <p style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 500 }}>
                  Order #{order.orderNumber}
                </p>
                <p style={{ margin: "0 0 4px", fontSize: 13, color: "var(--color-text-muted)" }}>
                  GST Invoice: {order.gstInvoiceNumber}
                </p>
                <p style={{ margin: 0, fontSize: 13, color: "var(--color-text-muted)" }}>
                  {order.itemCount} {order.itemCount === 1 ? "item" : "items"} ·{" "}
                  Payment: {order.paymentStatus} · Status:{" "}
                  {order.fulfillmentStatus}
                </p>
              </div>
              <div style={{ textAlign: "right" }}>
                <p style={{ margin: "0 0 4px", fontSize: 18, fontWeight: 500 }}>
                  {formatInrPaise(order.grandTotal.amountMinor)}
                </p>
                <p style={{ margin: 0, fontSize: 12, color: "var(--color-text-muted)" }}>
                  {new Date(order.createdAt).toLocaleDateString("en-IN")}
                </p>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}
