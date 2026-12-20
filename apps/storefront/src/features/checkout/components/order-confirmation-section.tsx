"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { CheckoutSessionStatusResponse } from "@silver/api-contracts";
import styles from "./checkout-section.module.css";

interface OrderConfirmationSectionProps {
  sessionId: string;
}

export function OrderConfirmationSection({
  sessionId,
}: OrderConfirmationSectionProps) {
  const [statusData, setStatusData] =
    useState<CheckoutSessionStatusResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!sessionId) {
      setErrorMsg("Missing checkout session reference.");
      return;
    }
    let active = true;
    void (async () => {
      try {
        const res = await fetch(
          `/api/storefront/checkout/sessions/${encodeURIComponent(sessionId)}/status`,
          { cache: "no-store" }
        );
        const data = (await res.json()) as CheckoutSessionStatusResponse & {
          error?: { message?: string };
        };
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(data.error?.message ?? "Unable to fetch order status.");
          return;
        }
        setStatusData(data);
      } catch {
        if (active) setErrorMsg("Network error checking order status.");
      }
    })();
    return () => {
      active = false;
    };
  }, [sessionId]);

  return (
    <section className={styles.section}>
      <h1 className={styles.heading}>Order Status</h1>
      {errorMsg ? <p className={styles.errorText}>{errorMsg}</p> : null}
      {!statusData && !errorMsg ? (
        <p className={styles.muted}>Verifying your order with the server...</p>
      ) : null}
      {statusData ? (
        <div className={styles.summaryCard} style={{ maxWidth: 640 }}>
          <p style={{ margin: "0 0 12px", fontSize: 18 }}>
            Status: <strong>{statusData.status}</strong> (Payment:{" "}
            <strong>{statusData.paymentStatus}</strong>)
          </p>
          {statusData.orderNumber ? (
            <p className={styles.infoNote}>
              Order Number: <strong>{statusData.orderNumber}</strong>
            </p>
          ) : null}
          {statusData.gstInvoiceNumber ? (
            <p className={styles.infoNote}>
              GST Invoice: <strong>{statusData.gstInvoiceNumber}</strong>
            </p>
          ) : null}
          <div style={{ display: "flex", gap: 16, marginTop: 24 }}>
            <Link href="/account/orders" className={styles.primaryButton}>
              View My Orders
            </Link>
            <Link href="/collections/all" className={styles.outlineButton}>
              Continue Shopping
            </Link>
          </div>
        </div>
      ) : null}
    </section>
  );
}
