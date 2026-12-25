"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { InfoBar } from "../../../components/ui/info-bar";
import type { AdminDashboardOverviewData } from "../types";

const POLL_INTERVAL_MS = 15_000;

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

function formatIstTime(isoOrMs: string | number | null): string {
  if (isoOrMs === null) return "—";
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function formatIstDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function paymentBadgeClass(status: string): string {
  if (status === "PAID") return "admin-badge admin-badge-ok";
  if (status === "FAILED") return "admin-badge admin-badge-danger";
  if (status === "PARTIALLY_REFUNDED" || status === "REFUNDED") {
    return "admin-badge admin-badge-warn";
  }
  return "admin-badge";
}

function fulfillmentBadgeClass(status: string): string {
  if (status === "DELIVERED" || status === "POS_HANDOVER") {
    return "admin-badge admin-badge-ok";
  }
  if (status === "CANCELLED" || status === "RETURNED") {
    return "admin-badge admin-badge-danger";
  }
  if (status === "SHIPPED" || status === "PACKED") {
    return "admin-badge admin-badge-warn";
  }
  return "admin-badge";
}

export function OperationsOverview({
  initialData,
}: {
  initialData: AdminDashboardOverviewData | null;
}) {
  const [data, setData] = useState<AdminDashboardOverviewData | null>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [savingFlag, setSavingFlag] = useState<string | null>(null);
  const [verifyingAudit, setVerifyingAudit] = useState(false);
  const [bannerDraft, setBannerDraft] = useState(
    initialData?.systemFlags.maintenanceBanner ?? ""
  );
  const [showBannerEditor, setShowBannerEditor] = useState(false);
  const [lastClientSyncMs, setLastClientSyncMs] = useState<number | null>(
    initialData ? Date.now() : null
  );

  const fetchOverview = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setRefreshing(true);
    }
    try {
      const res = await fetch("/admin/api/admin/dashboard/overview", {
        cache: "no-store",
      });
      if (!res.ok) {
        if (!opts?.silent) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          setErrorMsg(
            body.error?.message ?? "Unable to refresh live overview metrics."
          );
        }
        return;
      }
      const fresh = (await res.json()) as AdminDashboardOverviewData;
      setData(fresh);
      setBannerDraft((prev) =>
        showBannerEditor ? prev : (fresh.systemFlags.maintenanceBanner ?? "")
      );
      setLastClientSyncMs(Date.now());
      setErrorMsg("");
    } catch {
      if (!opts?.silent) {
        setErrorMsg("Network error while syncing with Cloudflare D1.");
      }
    } finally {
      if (!opts?.silent) {
        setRefreshing(false);
      }
    }
  }, [showBannerEditor]);

  useEffect(() => {
    if (initialData === null) {
      void fetchOverview();
    }
  }, [initialData, fetchOverview]);

  useEffect(() => {
    if (!autoRefresh) {
      return undefined;
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchOverview({ silent: true });
      }
    }, POLL_INTERVAL_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void fetchOverview({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [autoRefresh, fetchOverview]);

  async function patchSystemFlag(
    key: string,
    payload: Record<string, boolean | string | null>,
    successText: string
  ) {
    setSavingFlag(key);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch("/admin/api/admin/system/flags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "Failed to update system flag.");
        return;
      }
      setStatusMsg(successText);
      await fetchOverview({ silent: true });
    } catch {
      setErrorMsg("Network error while updating system flag.");
    } finally {
      setSavingFlag(null);
    }
  }

  async function handleToggleCheckout() {
    if (!data?.systemFlags.canToggle) return;
    const next = !data.systemFlags.checkoutEnabled;
    if (
      !next &&
      !window.confirm(
        "Pause Checkout across the entire live storefront? Customers will not be able to place new orders until re-enabled."
      )
    ) {
      return;
    }
    await patchSystemFlag(
      "CHECKOUT_ENABLED",
      { CHECKOUT_ENABLED: next },
      next
        ? "Checkout is now ON — customers can place orders."
        : "Checkout PAUSED immediately across storefront & API."
    );
  }

  async function handleToggleCod() {
    if (!data?.systemFlags.canToggle) return;
    const next = !data.systemFlags.codGlobalEnabled;
    await patchSystemFlag(
      "COD_GLOBAL_ENABLED",
      { COD_GLOBAL_ENABLED: next },
      next
        ? "Global Insured COD enabled."
        : "Global Insured COD turned OFF — prepaid only."
    );
  }

  async function handleToggleMaintenance() {
    if (!data?.systemFlags.canToggle) return;
    const next = !data.systemFlags.maintenanceMode;
    if (
      next &&
      !window.confirm(
        "Enable Maintenance Mode? Checkout will return 503 Maintenance across the live storefront."
      )
    ) {
      return;
    }
    await patchSystemFlag(
      "MAINTENANCE_MODE",
      { MAINTENANCE_MODE: next },
      next
        ? "Maintenance Mode enabled."
        : "Maintenance Mode turned OFF — platform live."
    );
  }

  async function handleSaveBanner(e: React.FormEvent) {
    e.preventDefault();
    if (!data?.systemFlags.canToggle) return;
    await patchSystemFlag(
      "MAINTENANCE_BANNER",
      { MAINTENANCE_BANNER: bannerDraft.trim() || null },
      "Maintenance banner message saved."
    );
    setShowBannerEditor(false);
  }

  async function handleReverifyAudit(
    e: React.MouseEvent<HTMLButtonElement>
  ) {
    e.preventDefault();
    e.stopPropagation();
    setVerifyingAudit(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const res = await fetch("/admin/api/admin/audit/verify", {
        cache: "no-store",
      });
      const body = (await res.json().catch(() => ({}))) as {
        valid?: boolean;
        checkedRows?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "Failed to verify audit hash chain.");
        return;
      }
      setStatusMsg(
        body.valid
          ? `WORM SHA-256 chain VERIFIED across ${body.checkedRows ?? 0} entries.`
          : "ALERT — tamper mismatch detected in audit hash chain!"
      );
      await fetchOverview({ silent: true });
    } catch {
      setErrorMsg("Network error while verifying audit ledger.");
    } finally {
      setVerifyingAudit(false);
    }
  }

  const checkoutOn = data ? data.systemFlags.checkoutEnabled : true;
  const codOn = data ? data.systemFlags.codGlobalEnabled : true;
  const maintenanceOn = data ? data.systemFlags.maintenanceMode : false;
  const canToggle = data?.systemFlags.canToggle === true;

  const rates = data?.metalRates ?? null;
  const rateHint = rates
    ? `Source: ${rates.source} · ${rates.isManualLock ? "Manual lock" : rates.isFresh ? "Live" : "Expired"}`
    : "No snapshot";
  const rate999Hint =
    data && data.unresolvedRateAnomalies > 0
      ? `${data.unresolvedRateAnomalies} anomaly alert${data.unresolvedRateAnomalies === 1 ? "" : "s"}`
      : rates
        ? `990: ${formatInrPaise(rates.silver990PerGramPaise)}`
        : "Bullion benchmark";

  const metrics: Array<{
    label: string;
    value: string;
    hint: string;
    href: string;
    tone?: "ok" | "danger" | "warn" | "neutral";
    showVerifyBtn?: boolean;
  }> = [
    {
      label: "Active Products",
      value: data ? String(data.catalogue.activeProducts) : "—",
      hint: data
        ? `${data.catalogue.draftProducts} draft · ${data.catalogue.activeVariants} active SKUs`
        : "Live on Storefront",
      href: "/products",
    },
    {
      label: "925 Sterling / g",
      value: rates ? formatInrPaise(rates.silver925PerGramPaise) : "—",
      hint: rateHint,
      href: "/pricing/metal-rates",
      tone: rates && !rates.isFresh && !rates.isManualLock ? "warn" : "neutral",
    },
    {
      label: "999 Fine / g",
      value: rates ? formatInrPaise(rates.silver999PerGramPaise) : "—",
      hint: rate999Hint,
      href: "/pricing/metal-rates",
      tone: data && data.unresolvedRateAnomalies > 0 ? "danger" : "neutral",
    },
    {
      label: "Orders & Revenue",
      value: data ? String(data.orders.totalOrders) : "—",
      hint: data
        ? `${data.orders.ordersToday} today · ${formatInrPaise(data.orders.paidRevenueTotalPaise)} paid`
        : "All-time D1 totals",
      href: "/orders",
    },
    {
      label: "Stores & Vaults",
      value: data ? String(data.inventory.activeStores) : "—",
      hint: data
        ? `${data.inventory.onlineWarehouses} online · ${data.inventory.showrooms} showroom · ${data.inventory.availableSkuUnits} units`
        : "Online + Showrooms",
      href: "/inventory",
    },
    {
      label: "Audit Hash Chain",
      value: data ? (data.audit.valid ? "VERIFIED" : "ALERT") : "—",
      hint: data
        ? `${data.audit.checkedCount} WORM entries checked`
        : "WORM SHA-256 ledger",
      href: "/audit-log",
      tone: data ? (data.audit.valid ? "ok" : "danger") : "neutral",
      showVerifyBtn: true,
    },
  ];

  const attentionPills: Array<{
    label: string;
    href: string;
    cls: string;
  }> = data
    ? [
        {
          label: `To Pack / Dispatch: ${data.orders.pendingDispatchCount}`,
          href: "/orders",
          cls:
            data.orders.pendingDispatchCount > 0
              ? "admin-badge admin-badge-warn"
              : "admin-badge",
        },
        {
          label: `Open Returns: ${data.returns.openReturnsCount} (${data.returns.quarantineReturnsCount} in quarantine)`,
          href: "/returns",
          cls:
            data.returns.openReturnsCount > 0
              ? "admin-badge admin-badge-warn"
              : "admin-badge",
        },
        {
          label: `Pending Refunds: ${data.returns.pendingRefundsCount}`,
          href: "/returns",
          cls:
            data.returns.pendingRefundsCount > 0
              ? "admin-badge admin-badge-danger"
              : "admin-badge",
        },
        {
          label: `Low / OOS SKUs: ${data.inventory.lowStockCount} low · ${data.inventory.outOfStockCount} out`,
          href: "/inventory",
          cls:
            data.inventory.outOfStockCount > 0
              ? "admin-badge admin-badge-danger"
              : data.inventory.lowStockCount > 0
                ? "admin-badge admin-badge-warn"
                : "admin-badge admin-badge-ok",
        },
        {
          label: `Rate Anomalies: ${data.unresolvedRateAnomalies}`,
          href: "/pricing/metal-rates",
          cls:
            data.unresolvedRateAnomalies > 0
              ? "admin-badge admin-badge-danger"
              : "admin-badge admin-badge-ok",
        },
        {
          label: `Gateway: ${data.paymentGateway.provider} (${data.paymentGateway.configured ? "Configured" : "Keys Missing"}) · COD Cap ${formatInrPaise(data.paymentGateway.maxCodOrderPaise)}`,
          href: "/audit-log",
          cls: data.paymentGateway.configured
            ? "admin-badge admin-badge-ok"
            : "admin-badge admin-badge-warn",
        },
      ]
    : [];

  const shortcuts = [
    {
      href: "/content",
      title: "Edit Storefront Sections",
      desc: "Change hero banner, headings, gender/occasion cards, and guides.",
      badge: data ? `${data.catalogue.publishedContentBlocks} blocks` : null,
    },
    {
      href: "/products",
      title: "Products & R2 Media",
      desc: "Edit existing SKUs, making charges, status, and studio photos.",
      badge: data ? `${data.catalogue.activeProducts} active` : null,
    },
    {
      href: "/categories",
      title: "Categories & Collections",
      desc: "Update HSN codes, return windows, and collection banners.",
      badge: data
        ? `${data.catalogue.activeCategories} cats · ${data.catalogue.activeCollections} colls`
        : null,
    },
    {
      href: "/pricing/metal-rates",
      title: "Rates & Bullion Rules",
      desc: "Lock IBJA silver rate, edit import duty %, spread %, and GST.",
      badge: rates ? rates.source : "No rate",
    },
    {
      href: "/orders",
      title: "Orders & Dispatch",
      desc: "Manage packing, seal proofs, shipments, and WORM GST invoices.",
      badge: data ? `${data.orders.pendingDispatchCount} pending` : null,
    },
    {
      href: "/returns",
      title: "Returns & Refunds",
      desc: "Quarantine unboxing check, QC decision, and Maker-Checker refunds.",
      badge: data ? `${data.returns.openReturnsCount} open` : null,
    },
    {
      href: "/hallmark-records",
      title: "BIS Hallmarks & Pieces",
      desc: "Register tagged silver pieces and attach HUID certificates.",
      badge: data ? `${data.inventory.hallmarkedPieces} HUID` : null,
    },
    {
      href: "/promotions",
      title: "Promotions & Coupons",
      desc: "Create flat ₹, order %, or making-charge discount codes.",
      badge: data ? `${data.promotions.activePromotionsCount} active` : null,
    },
  ];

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
            <h1
              style={{
                margin: 0,
                fontSize: 26,
                fontWeight: 600,
                letterSpacing: "-0.02em",
              }}
            >
              Operations Overview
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
                background: autoRefresh
                  ? "var(--admin-success-bg)"
                  : "var(--admin-surface-muted)",
                color: autoRefresh
                  ? "var(--admin-success-ink)"
                  : "var(--admin-ink-subtle)",
                border: `1px solid ${
                  autoRefresh
                    ? "var(--admin-success-border)"
                    : "var(--admin-border)"
                }`,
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
          <p
            style={{
              margin: "6px 0 0",
              fontSize: 13,
              color: "var(--admin-ink-subtle)",
            }}
          >
            Real-time control centre for Shri Gaajanmaa Silver across D1, R2, pricing, and compliance.
            {lastClientSyncMs !== null
              ? ` · Last synced ${formatIstTime(lastClientSyncMs)} IST`
              : ""}
          </p>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 8,
          }}
        >
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
            {canToggle ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleToggleCheckout()}
                  disabled={savingFlag !== null}
                  title="Toggle global checkout kill-switch in DB_OPS_AUDIT.system_flags"
                  className={
                    checkoutOn
                      ? "admin-badge admin-badge-ok"
                      : "admin-badge admin-badge-danger"
                  }
                  style={{ cursor: "pointer" }}
                >
                  Checkout: {checkoutOn ? "ON" : "PAUSED"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleCod()}
                  disabled={savingFlag !== null}
                  title="Toggle global insured COD in DB_OPS_AUDIT.system_flags"
                  className={
                    codOn
                      ? "admin-badge admin-badge-ok"
                      : "admin-badge admin-badge-warn"
                  }
                  style={{ cursor: "pointer" }}
                >
                  COD: {codOn ? "ON" : "OFF"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleMaintenance()}
                  disabled={savingFlag !== null}
                  title="Toggle maintenance mode in DB_OPS_AUDIT.system_flags"
                  className={
                    maintenanceOn
                      ? "admin-badge admin-badge-danger"
                      : "admin-badge admin-badge-ok"
                  }
                  style={{ cursor: "pointer" }}
                >
                  Maintenance: {maintenanceOn ? "ON" : "OFF"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowBannerEditor((v) => !v)}
                  className="admin-btn-outline"
                  style={{ height: 26, padding: "0 10px", fontSize: 11 }}
                >
                  Banner
                </button>
              </>
            ) : (
              <>
                <span
                  className={
                    checkoutOn
                      ? "admin-badge admin-badge-ok"
                      : "admin-badge admin-badge-danger"
                  }
                >
                  Checkout: {checkoutOn ? "ON" : "PAUSED"}
                </span>
                <span
                  className={
                    codOn
                      ? "admin-badge admin-badge-ok"
                      : "admin-badge admin-badge-warn"
                  }
                >
                  COD: {codOn ? "ON" : "OFF"}
                </span>
                <span
                  className={
                    maintenanceOn
                      ? "admin-badge admin-badge-danger"
                      : "admin-badge admin-badge-ok"
                  }
                >
                  Maintenance: {maintenanceOn ? "ON" : "OFF"}
                </span>
              </>
            )}
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className="admin-btn-outline"
              style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
            >
              Auto-refresh: {autoRefresh ? "ON (15s)" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => void fetchOverview()}
              disabled={refreshing}
              className="admin-btn-outline"
              style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
            >
              {refreshing ? "Syncing..." : "Refresh Now"}
            </button>
          </div>
        </div>
      </div>

      {showBannerEditor && canToggle ? (
        <form
          onSubmit={(e) => void handleSaveBanner(e)}
          className="admin-card"
          style={{
            padding: 14,
            display: "flex",
            gap: 10,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <input
            className="admin-input"
            style={{ flex: "1 1 280px" }}
            placeholder="Optional maintenance banner message shown on 503 Maintenance"
            value={bannerDraft}
            maxLength={240}
            onChange={(e) => setBannerDraft(e.target.value)}
          />
          <button
            type="submit"
            disabled={savingFlag !== null}
            className="admin-btn-primary"
            style={{ height: 34 }}
          >
            Save Banner
          </button>
          <button
            type="button"
            onClick={() => setShowBannerEditor(false)}
            className="admin-btn-outline"
            style={{ height: 34 }}
          >
            Cancel
          </button>
        </form>
      ) : null}

      {statusMsg ? (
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
          {statusMsg}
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

      <InfoBar
        title="How this Admin Console works"
        description="Every metric below is queried live from Cloudflare D1 (DB_CORE & DB_OPS_AUDIT) with zero cache and auto-refreshes every 15 seconds while this tab is visible. Toggle Checkout, COD, or Maintenance above to enforce live kill-switches immediately."
        affects={["Live Storefront", "Pricing & GST Invoices", "Stock & Hallmarks"]}
      />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
          gap: 14,
        }}
      >
        {metrics.map((m) => (
          <Link
            key={m.label}
            href={m.href}
            className="admin-card"
            style={{
              padding: "18px 20px",
              textDecoration: "none",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  color: "var(--admin-ink-subtle)",
                }}
              >
                {m.label}
              </div>
              {m.showVerifyBtn ? (
                <button
                  type="button"
                  onClick={(e) => void handleReverifyAudit(e)}
                  disabled={verifyingAudit}
                  className="admin-btn-outline"
                  style={{ height: 22, padding: "0 7px", fontSize: 10 }}
                >
                  {verifyingAudit ? "..." : "Re-verify"}
                </button>
              ) : null}
            </div>
            <div
              className="admin-tabular"
              style={{
                fontSize: 24,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color:
                  m.tone === "ok"
                    ? "var(--admin-success-ink)"
                    : m.tone === "danger"
                      ? "var(--admin-danger-ink)"
                      : m.tone === "warn"
                        ? "var(--admin-warn-ink)"
                        : "var(--admin-ink)",
              }}
            >
              {m.value}
            </div>
            <div style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>
              {m.hint}
            </div>
          </Link>
        ))}
      </div>

      {attentionPills.length > 0 ? (
        <section
          className="admin-card"
          style={{
            padding: "14px 18px",
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
              color: "var(--admin-ink-subtle)",
              marginRight: 4,
            }}
          >
            Operational Attention
          </span>
          {attentionPills.map((pill) => (
            <Link
              key={pill.label}
              href={pill.href}
              className={pill.cls}
              style={{ textDecoration: "none" }}
            >
              {pill.label}
            </Link>
          ))}
        </section>
      ) : null}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          gap: 14,
        }}
      >
        <section className="admin-card" style={{ padding: 20 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
              Latest Orders
            </h2>
            <Link
              href="/orders"
              style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}
            >
              View all →
            </Link>
          </div>
          {!data || data.orders.recent.length === 0 ? (
            <p
              style={{
                margin: 0,
                fontSize: 13,
                color: "var(--admin-ink-subtle)",
              }}
            >
              No orders placed yet. New storefront and POS orders will appear here automatically.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {data.orders.recent.map((o) => (
                <Link
                  key={o.id}
                  href={`/orders/${encodeURIComponent(o.id)}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid var(--admin-border)",
                    background: "var(--admin-bg)",
                    textDecoration: "none",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <strong style={{ fontSize: 13 }}>{o.orderNumber}</strong>
                      <span className="admin-badge" style={{ fontSize: 9.5 }}>
                        {o.channel}
                      </span>
                    </div>
                    <div
                      style={{
                        marginTop: 4,
                        fontSize: 11.5,
                        color: "var(--admin-ink-subtle)",
                      }}
                    >
                      {formatIstDateTime(o.createdAt)} IST
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-end",
                      gap: 5,
                      flexShrink: 0,
                    }}
                  >
                    <strong className="admin-tabular" style={{ fontSize: 13 }}>
                      {formatInrPaise(o.grandTotalPaise)}
                    </strong>
                    <div style={{ display: "flex", gap: 4 }}>
                      <span
                        className={paymentBadgeClass(o.paymentStatus)}
                        style={{ fontSize: 9.5, padding: "2px 6px" }}
                      >
                        {o.paymentStatus}
                      </span>
                      <span
                        className={fulfillmentBadgeClass(o.fulfillmentStatus)}
                        style={{ fontSize: 9.5, padding: "2px 6px" }}
                      >
                        {o.fulfillmentStatus}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="admin-card" style={{ padding: 20 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
              Recent WORM Audit Activity
            </h2>
            <Link
              href="/audit-log"
              style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}
            >
              Open ledger →
            </Link>
          </div>
          {!data || data.audit.recent.length === 0 ? (
            <p
              style={{
                margin: 0,
                fontSize: 13,
                color: "var(--admin-ink-subtle)",
              }}
            >
              No audit events recorded yet.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {data.audit.recent.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid var(--admin-border)",
                    background: "var(--admin-bg)",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 12.5,
                        fontWeight: 600,
                        wordBreak: "break-word",
                      }}
                    >
                      {entry.action}
                    </div>
                    <div
                      style={{
                        marginTop: 3,
                        fontSize: 11.5,
                        color: "var(--admin-ink-subtle)",
                        wordBreak: "break-word",
                      }}
                    >
                      {entry.entityType} · {entry.actorType}: {entry.actorId}
                    </div>
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: "var(--admin-ink-subtle)",
                      whiteSpace: "nowrap",
                      flexShrink: 0,
                    }}
                  >
                    {formatIstDateTime(entry.createdAt)} IST
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="admin-card" style={{ padding: 22 }}>
        <h2 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 600 }}>
          Control Shortcuts
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 12,
          }}
        >
          {shortcuts.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              style={{
                padding: 14,
                borderRadius: 8,
                border: "1px solid var(--admin-border)",
                background: "var(--admin-bg)",
                textDecoration: "none",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 600 }}>{item.title}</div>
                {item.badge ? (
                  <span
                    className="admin-badge"
                    style={{ fontSize: 9.5, padding: "2px 6px" }}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "var(--admin-ink-subtle)",
                  lineHeight: 1.45,
                }}
              >
                {item.desc}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
