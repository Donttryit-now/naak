"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";
import type {
  AuditActorType,
  AuditChainVerifyResult,
  AuditLogEntry,
  AuditLogPageResponse,
  SecurityEventsResponse,
  SecuritySeverity,
  SystemFlagsResponse,
} from "../types";

const POLL_INTERVAL_MS = 15_000;

const ENTITY_TYPE_OPTIONS = [
  "",
  "orders",
  "products",
  "inventory_balances",
  "metal_rate_snapshots",
  "promotions",
  "system_flags",
  "compliance_config",
  "stores",
  "staff_users",
  "returns",
  "refunds",
  "cms_content_blocks",
  "categories",
  "collections",
] as const;

interface ActiveFilters {
  entityType: string;
  actorType: "" | AuditActorType;
  action: string;
  entityId: string;
}

const EMPTY_FILTERS: ActiveFilters = {
  entityType: "",
  actorType: "",
  action: "",
  entityId: "",
};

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

function formatIstDateTime(isoOrMs: string | number): string {
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function truncateHash(hash: string | null): string {
  if (!hash) return "—";
  if (hash.length <= 20) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-8)}`;
}

function prettyJson(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function compactDetails(value: unknown): string {
  if (value === null || value === undefined) return "—";
  try {
    const str = typeof value === "string" ? value : JSON.stringify(value);
    return str.length > 90 ? `${str.slice(0, 90)}…` : str;
  } catch {
    return String(value);
  }
}

function csvEscape(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function severityBadgeClass(severity: SecuritySeverity): string {
  if (severity === "CRITICAL" || severity === "HIGH") {
    return "admin-badge admin-badge-danger";
  }
  return "admin-badge admin-badge-warn";
}

export function AuditLedgerManager() {
  const [activeTab, setActiveTab] = useState<"audit" | "security">("audit");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncMs, setLastSyncMs] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Kill-Switches state
  const [flagsData, setFlagsData] = useState<SystemFlagsResponse | null>(null);
  const [checkoutEnabled, setCheckoutEnabled] = useState(true);
  const [codEnabled, setCodEnabled] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [banner, setBanner] = useState("");
  const [savingFlags, setSavingFlags] = useState(false);

  // Chain verification state
  const [verifyResult, setVerifyResult] = useState<AuditChainVerifyResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifiedAtMs, setVerifiedAtMs] = useState<number | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);

  // Audit ledger state
  const [draftFilters, setDraftFilters] = useState<ActiveFilters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<ActiveFilters>(EMPTY_FILTERS);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [expandedSeq, setExpandedSeq] = useState<number | null>(null);

  // Security events state
  const [securitySeverity, setSecuritySeverity] = useState<"" | SecuritySeverity>("");
  const [securityData, setSecurityData] = useState<SecurityEventsResponse | null>(null);
  const [loadingSecurity, setLoadingSecurity] = useState(false);

  const flagsDirty = useMemo(() => {
    if (!flagsData) return false;
    const eff = flagsData.effective;
    return (
      checkoutEnabled !== eff.checkoutEnabled ||
      codEnabled !== eff.codGlobalEnabled ||
      maintenanceMode !== eff.maintenanceMode ||
      banner.trim() !== (eff.maintenanceBanner ?? "").trim()
    );
  }, [flagsData, checkoutEnabled, codEnabled, maintenanceMode, banner]);

  const flagsDirtyRef = useRef(flagsDirty);
  flagsDirtyRef.current = flagsDirty;

  const lastFlagMeta = useMemo(() => {
    if (!flagsData || flagsData.rows.length === 0) return null;
    return flagsData.rows.reduce((latest, cur) =>
      cur.updated_at_ms > latest.updated_at_ms ? cur : latest
    );
  }, [flagsData]);

  const canEditFlags = flagsData?.canEdit ?? false;

  const applyEffectiveToDraft = useCallback((eff: SystemFlagsResponse["effective"]) => {
    setCheckoutEnabled(eff.checkoutEnabled);
    setCodEnabled(eff.codGlobalEnabled);
    setMaintenanceMode(eff.maintenanceMode);
    setBanner(eff.maintenanceBanner ?? "");
  }, []);

  const fetchFlags = useCallback(
    async (opts?: { forceSyncDraft?: boolean }) => {
      const res = await fetch("/admin/api/admin/system/flags", {
        cache: "no-store",
      });
      if (!res.ok) {
        return false;
      }
      const data = (await res.json()) as SystemFlagsResponse;
      setFlagsData(data);
      if (opts?.forceSyncDraft || !flagsDirtyRef.current) {
        applyEffectiveToDraft(data.effective);
      }
      return true;
    },
    [applyEffectiveToDraft]
  );

  const fetchLogs = useCallback(
    async (
      filters: ActiveFilters,
      opts?: { cursor?: string | null; append?: boolean; silent?: boolean }
    ) => {
      if (opts?.append) {
        setLoadingMore(true);
      } else if (!opts?.silent) {
        setLoadingLogs(true);
      }
      try {
        const qs = new URLSearchParams({ limit: "30" });
        if (filters.entityType) qs.set("entityType", filters.entityType);
        if (filters.actorType) qs.set("actorType", filters.actorType);
        if (filters.action.trim()) qs.set("action", filters.action.trim());
        if (filters.entityId.trim()) qs.set("entityId", filters.entityId.trim());
        if (opts?.cursor) qs.set("cursor", opts.cursor);

        const res = await fetch(`/admin/api/admin/audit/logs?${qs.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (!opts?.silent) {
            const b = (await res.json().catch(() => ({}))) as {
              error?: { message?: string };
            };
            setErrorMsg(b.error?.message ?? "Failed to load audit logs.");
          }
          return false;
        }
        const page = (await res.json()) as AuditLogPageResponse;
        if (opts?.append) {
          setLogs((prev) => {
            const seen = new Set(prev.map((e) => e.id));
            const extra = page.items.filter((e) => !seen.has(e.id));
            return [...prev, ...extra];
          });
        } else {
          setLogs(page.items);
        }
        setNextCursor(page.nextCursor);
        setHasMore(page.hasMore);
        return true;
      } finally {
        if (opts?.append) {
          setLoadingMore(false);
        } else if (!opts?.silent) {
          setLoadingLogs(false);
        }
      }
    },
    []
  );

  const runVerifyChain = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setVerifying(true);
    }
    try {
      const res = await fetch("/admin/api/admin/audit/verify", {
        cache: "no-store",
      });
      if (!res.ok) {
        if (!opts?.silent) {
          const b = (await res.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          setErrorMsg(b.error?.message ?? "Failed to verify audit hash chain.");
        }
        return false;
      }
      const result = (await res.json()) as AuditChainVerifyResult;
      setVerifyResult(result);
      setVerifiedAtMs(Date.now());
      return true;
    } finally {
      if (!opts?.silent) {
        setVerifying(false);
      }
    }
  }, []);

  const fetchSecurityEvents = useCallback(
    async (severity: "" | SecuritySeverity, opts?: { silent?: boolean }) => {
      if (!opts?.silent) {
        setLoadingSecurity(true);
      }
      try {
        const suffix = severity ? `?severity=${encodeURIComponent(severity)}` : "";
        const res = await fetch(`/admin/api/admin/audit/security-events${suffix}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (!opts?.silent) {
            const b = (await res.json().catch(() => ({}))) as {
              error?: { message?: string };
            };
            setErrorMsg(b.error?.message ?? "Failed to load security events.");
          }
          return false;
        }
        const data = (await res.json()) as SecurityEventsResponse;
        setSecurityData(data);
        return true;
      } finally {
        if (!opts?.silent) {
          setLoadingSecurity(false);
        }
      }
    },
    []
  );

  const refreshAll = useCallback(
    async (opts?: { silent?: boolean; forceSyncDraft?: boolean }) => {
      if (!opts?.silent) {
        setRefreshing(true);
      }
      try {
        await Promise.all([
          fetchFlags({ forceSyncDraft: opts?.forceSyncDraft }),
          fetchLogs(appliedFilters, { silent: opts?.silent }),
          runVerifyChain({ silent: opts?.silent }),
          fetchSecurityEvents(securitySeverity, { silent: opts?.silent }),
        ]);
        setLastSyncMs(Date.now());
        if (!opts?.silent) {
          setErrorMsg("");
        }
      } catch {
        if (!opts?.silent) {
          setErrorMsg("Network error while syncing with Cloudflare D1.");
        }
      } finally {
        if (!opts?.silent) {
          setRefreshing(false);
        }
      }
    },
    [appliedFilters, fetchFlags, fetchLogs, fetchSecurityEvents, runVerifyChain, securitySeverity]
  );

  useEffect(() => {
    void refreshAll({ forceSyncDraft: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!autoRefresh) {
      return undefined;
    }
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshAll({ silent: true });
      }
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshAll({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoRefresh, refreshAll]);

  async function handleSaveFlags(e: React.FormEvent) {
    e.preventDefault();
    if (!canEditFlags || !flagsData) return;

    const eff = flagsData.effective;
    if (eff.checkoutEnabled && !checkoutEnabled) {
      if (
        !window.confirm(
          "Pause Checkout across the entire live storefront? Customers will be blocked from placing new orders until re-enabled."
        )
      ) {
        return;
      }
    }
    if (!eff.maintenanceMode && maintenanceMode) {
      if (
        !window.confirm(
          "Enable Maintenance Mode? Checkout will return 503 Maintenance across the live storefront."
        )
      ) {
        return;
      }
    }

    setSavingFlags(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch("/admin/api/admin/system/flags", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          CHECKOUT_ENABLED: checkoutEnabled,
          COD_GLOBAL_ENABLED: codEnabled,
          MAINTENANCE_MODE: maintenanceMode,
          MAINTENANCE_BANNER: banner.trim() || null,
        }),
      });
      const b = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(b.error?.message ?? "Failed to update kill-switches.");
        return;
      }
      setStatusMsg(
        "System kill-switches updated, enforced live, and appended to the WORM SHA-256 audit chain."
      );
      await Promise.all([
        fetchFlags({ forceSyncDraft: true }),
        fetchLogs(appliedFilters, { silent: true }),
        runVerifyChain({ silent: true }),
      ]);
      setLastSyncMs(Date.now());
    } catch {
      setErrorMsg("Network error while updating kill-switches.");
    } finally {
      setSavingFlags(false);
    }
  }

  function handleResetFlags() {
    if (!flagsData) return;
    applyEffectiveToDraft(flagsData.effective);
  }

  async function handleCopyHeadHash() {
    if (!verifyResult?.headHash) return;
    try {
      await navigator.clipboard.writeText(verifyResult.headHash);
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      setErrorMsg("Clipboard copy not permitted by browser.");
    }
  }

  async function handleApplyFilters(e: React.FormEvent) {
    e.preventDefault();
    const next: ActiveFilters = {
      entityType: draftFilters.entityType,
      actorType: draftFilters.actorType,
      action: draftFilters.action.trim().toUpperCase(),
      entityId: draftFilters.entityId.trim(),
    };
    setDraftFilters(next);
    setAppliedFilters(next);
    setExpandedSeq(null);
    setErrorMsg("");
    await fetchLogs(next);
    setLastSyncMs(Date.now());
  }

  async function handleClearFilters() {
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setExpandedSeq(null);
    setErrorMsg("");
    await fetchLogs(EMPTY_FILTERS);
    setLastSyncMs(Date.now());
  }

  async function handleLoadOlder() {
    if (!nextCursor || !hasMore) return;
    await fetchLogs(appliedFilters, { cursor: nextCursor, append: true });
  }

  async function handleChangeSeverity(next: "" | SecuritySeverity) {
    setSecuritySeverity(next);
    await fetchSecurityEvents(next);
  }

  function handleExportCsv() {
    const header = [
      "seq",
      "id",
      "fiscalYear",
      "action",
      "entityType",
      "entityId",
      "actorType",
      "actorId",
      "requestId",
      "prevHash",
      "entryHash",
      "createdAt",
      "before",
      "after",
    ].join(",");
    const lines = logs.map((e) =>
      [
        e.seq,
        e.id,
        e.fiscalYear,
        e.action,
        e.entityType,
        e.entityId,
        e.actorType,
        e.actorId,
        e.requestId,
        e.prevHash,
        e.entryHash,
        e.createdAt,
        e.before === null ? "" : JSON.stringify(e.before),
        e.after === null ? "" : JSON.stringify(e.after),
      ]
        .map(csvEscape)
        .join(",")
    );
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    triggerDownload(
      `audit-ledger-${stamp}.csv`,
      [header, ...lines].join("\n"),
      "text/csv;charset=utf-8"
    );
  }

  function handleExportJson() {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    triggerDownload(
      `audit-ledger-${stamp}.json`,
      JSON.stringify(logs, null, 2),
      "application/json;charset=utf-8"
    );
  }

  const highCritCount =
    (securityData?.counts.critical ?? 0) + (securityData?.counts.high ?? 0);

  const eff = flagsData?.effective;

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
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>
              Kill-Switches &amp; Audit Ledger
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
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Emergency store safety switches plus tamper-evident SHA-256 WORM activity logs.
            {lastSyncMs !== null ? ` · Last synced ${formatIstTime(lastSyncMs)} IST` : ""}
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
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
            onClick={() => void refreshAll()}
          >
            {refreshing ? "Syncing..." : "Refresh Now"}
          </button>
          <button
            type="button"
            className="admin-btn-primary"
            style={{ height: 34 }}
            disabled={verifying}
            onClick={() => void runVerifyChain()}
          >
            {verifying ? "Verifying..." : "Verify Hash Chain"}
          </button>
        </div>
      </div>

      <InfoBar
        title="Emergency Safety Controls & Compliance Ledger"
        description="Pause Checkout or COD instantly during extreme silver volatility or courier outages. Every admin and system mutation is permanently recorded below with cryptographic SHA-256 chaining in Cloudflare D1 (DB_OPS_AUDIT)."
        affects={["Global Checkout", "Insured COD", "Compliance Audit"]}
      />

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

      {/* Live Cryptographic Chain Verification Card */}
      <section
        className="admin-card"
        style={{
          padding: "16px 20px",
          display: "flex",
          flexWrap: "wrap",
          gap: 16,
          alignItems: "center",
          justifyContent: "space-between",
          borderColor: verifyResult
            ? verifyResult.valid
              ? "var(--admin-success-border)"
              : "var(--admin-danger-border)"
            : "var(--admin-border)",
          background: verifyResult
            ? verifyResult.valid
              ? "var(--admin-success-bg)"
              : "var(--admin-danger-bg)"
            : "var(--admin-surface)",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 240 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span
              className={
                verifyResult
                  ? verifyResult.valid
                    ? "admin-badge admin-badge-ok"
                    : "admin-badge admin-badge-danger"
                  : "admin-badge"
              }
            >
              {verifyResult
                ? verifyResult.valid
                  ? "CHAIN VERIFIED"
                  : "TAMPER ALERT"
                : "CHECKING..."}
            </span>
            <strong
              className="admin-tabular"
              style={{
                fontSize: 13.5,
                color: verifyResult
                  ? verifyResult.valid
                    ? "var(--admin-success-ink)"
                    : "var(--admin-danger-ink)"
                  : "var(--admin-ink)",
              }}
            >
              {verifyResult
                ? verifyResult.valid
                  ? `${verifyResult.checkedRows} immutable entries verified — zero tampering detected`
                  : `Mismatch at seq #${verifyResult.tamperedSeq ?? "?"}: ${verifyResult.reason ?? "Hash verification failed"}`
                : "Running full SHA-256 hash chain walk…"}
            </strong>
          </div>
          <div style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>
            Verified at {formatIstTime(verifiedAtMs)} IST
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11.5, color: "var(--admin-ink-muted)" }}>
            Head SHA-256:
          </span>
          <code
            style={{
              fontSize: 11.5,
              padding: "3px 8px",
              borderRadius: 6,
              background: "rgba(255,255,255,0.75)",
              border: "1px solid var(--admin-border)",
              color: "var(--admin-ink)",
            }}
            title={verifyResult?.headHash ?? ""}
          >
            {truncateHash(verifyResult?.headHash ?? null)}
          </code>
          {verifyResult?.headHash ? (
            <button
              type="button"
              className="admin-btn-outline"
              style={{ height: 26, padding: "0 9px", fontSize: 11 }}
              onClick={() => void handleCopyHeadHash()}
            >
              {copiedHash ? "Copied" : "Copy"}
            </button>
          ) : null}
        </div>
      </section>

      {/* Storefront Kill-Switches Panel */}
      <form
        onSubmit={(e) => void handleSaveFlags(e)}
        className="admin-card"
        style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
              Storefront Kill-Switches
            </h2>
            {flagsDirty ? (
              <span className="admin-badge admin-badge-warn">Unsaved changes</span>
            ) : null}
            {!canEditFlags && flagsData ? (
              <span className="admin-badge">Read-only (AUDITOR)</span>
            ) : null}
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span
              className={
                (eff?.checkoutEnabled ?? true)
                  ? "admin-badge admin-badge-ok"
                  : "admin-badge admin-badge-danger"
              }
            >
              Checkout: {(eff?.checkoutEnabled ?? true) ? "ON" : "PAUSED"}
            </span>
            <span
              className={
                (eff?.codGlobalEnabled ?? true)
                  ? "admin-badge admin-badge-ok"
                  : "admin-badge admin-badge-warn"
              }
            >
              COD: {(eff?.codGlobalEnabled ?? true) ? "ON" : "OFF"}
            </span>
            <span
              className={
                (eff?.maintenanceMode ?? false)
                  ? "admin-badge admin-badge-danger"
                  : "admin-badge admin-badge-ok"
              }
            >
              Maintenance: {(eff?.maintenanceMode ?? false) ? "ON" : "OFF"}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, fontSize: 13 }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={checkoutEnabled}
              disabled={!canEditFlags || savingFlags}
              onChange={(e) => setCheckoutEnabled(e.target.checked)}
            />
            Checkout Enabled{" "}
            <InfoTip text="Turn off to pause all new orders temporarily across storefront & API." />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={codEnabled}
              disabled={!canEditFlags || savingFlags}
              onChange={(e) => setCodEnabled(e.target.checked)}
            />
            Global Insured COD Enabled{" "}
            <InfoTip text="Disable COD nationwide while keeping prepaid UPI/Cards active." />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={maintenanceMode}
              disabled={!canEditFlags || savingFlags}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
            />
            Maintenance Mode{" "}
            <InfoTip text="Returns 503 Maintenance with your banner message on checkout endpoints." />
          </label>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <input
            placeholder="Optional Maintenance Banner message"
            value={banner}
            maxLength={240}
            disabled={!canEditFlags || savingFlags}
            onChange={(e) => setBanner(e.target.value)}
            className="admin-input"
          />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 11.5,
              color: "var(--admin-ink-subtle)",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <span>
              {lastFlagMeta
                ? `Last updated by ${lastFlagMeta.updated_by_staff_id ?? "system"} · ${formatIstDateTime(lastFlagMeta.updated_at_ms)} IST`
                : "Using default baseline flags (no DB overrides saved yet)"}
            </span>
            <span className="admin-tabular">{banner.length}/240</span>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="submit"
            className="admin-btn-primary"
            disabled={!canEditFlags || savingFlags || !flagsDirty}
          >
            {savingFlags ? "Saving..." : "Save Kill-Switches"}
          </button>
          {flagsDirty ? (
            <button
              type="button"
              className="admin-btn-outline"
              style={{ height: 38 }}
              disabled={savingFlags}
              onClick={handleResetFlags}
            >
              Reset
            </button>
          ) : null}
        </div>
      </form>

      {/* Tabs: WORM Audit Ledger | Security Events */}
      <div style={{ display: "flex", gap: 8, borderBottom: "1px solid var(--admin-border)", paddingBottom: 10 }}>
        <button
          type="button"
          className={activeTab === "audit" ? "admin-btn-primary" : "admin-btn-outline"}
          style={{ height: 34 }}
          onClick={() => setActiveTab("audit")}
        >
          WORM Audit Ledger ({logs.length}{hasMore ? "+" : ""})
        </button>
        <button
          type="button"
          className={activeTab === "security" ? "admin-btn-primary" : "admin-btn-outline"}
          style={{ height: 34, display: "inline-flex", alignItems: "center", gap: 8 }}
          onClick={() => setActiveTab("security")}
        >
          Security Events ({securityData?.counts.total ?? 0})
          {highCritCount > 0 ? (
            <span
              className="admin-badge admin-badge-danger"
              style={{ fontSize: 9.5, padding: "1px 6px" }}
            >
              {highCritCount} high/crit
            </span>
          ) : null}
        </button>
      </div>

      {activeTab === "audit" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* Server-Side Filter Bar */}
          <form
            onSubmit={(e) => void handleApplyFilters(e)}
            className="admin-card"
            style={{
              padding: 14,
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              alignItems: "center",
            }}
          >
            <select
              className="admin-input"
              aria-label="Filter by Entity Type"
              value={draftFilters.entityType}
              onChange={(e) =>
                setDraftFilters((f) => ({ ...f, entityType: e.target.value }))
              }
            >
              <option value="">All Entities</option>
              {ENTITY_TYPE_OPTIONS.filter(Boolean).map((ent) => (
                <option key={ent} value={ent}>
                  {ent}
                </option>
              ))}
            </select>

            <select
              className="admin-input"
              aria-label="Filter by Actor Type"
              value={draftFilters.actorType}
              onChange={(e) =>
                setDraftFilters((f) => ({
                  ...f,
                  actorType: e.target.value as "" | AuditActorType,
                }))
              }
            >
              <option value="">All Actors</option>
              <option value="STAFF">STAFF</option>
              <option value="SYSTEM">SYSTEM</option>
              <option value="TERMINAL">TERMINAL</option>
            </select>

            <input
              className="admin-input"
              style={{ minWidth: 180 }}
              placeholder="Action (e.g. STAFF_LOGIN)"
              value={draftFilters.action}
              onChange={(e) =>
                setDraftFilters((f) => ({ ...f, action: e.target.value }))
              }
            />

            <input
              className="admin-input"
              style={{ minWidth: 180 }}
              placeholder="Entity ID"
              value={draftFilters.entityId}
              onChange={(e) =>
                setDraftFilters((f) => ({ ...f, entityId: e.target.value }))
              }
            />

            <button type="submit" className="admin-btn-primary" style={{ height: 38 }}>
              Apply Filters
            </button>
            <button
              type="button"
              className="admin-btn-outline"
              style={{ height: 38 }}
              onClick={() => void handleClearFilters()}
            >
              Clear
            </button>

            <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
              <button
                type="button"
                className="admin-btn-outline"
                style={{ height: 34 }}
                disabled={logs.length === 0}
                onClick={handleExportCsv}
              >
                Export CSV
              </button>
              <button
                type="button"
                className="admin-btn-outline"
                style={{ height: 34 }}
                disabled={logs.length === 0}
                onClick={handleExportJson}
              >
                Export JSON
              </button>
            </div>
          </form>

          {/* Expandable Audit Ledger Table */}
          {loadingLogs && logs.length === 0 ? (
            <div className="admin-card" style={{ padding: 28, textAlign: "center", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
              Loading immutable WORM audit entries…
            </div>
          ) : logs.length === 0 ? (
            <div className="admin-card" style={{ padding: 28, textAlign: "center", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
              No audit entries match the current filters.
            </div>
          ) : (
            <div className="admin-card" style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr
                    style={{
                      background: "var(--admin-surface-muted)",
                      borderBottom: "1px solid var(--admin-border)",
                    }}
                  >
                    {["#Seq", "Action", "Entity", "Actor", "Entity ID", "FY", "Time (IST)", "Inspect"].map((h) => (
                      <th
                        key={h}
                        style={{
                          textAlign: "left",
                          padding: "11px 14px",
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: "0.05em",
                          textTransform: "uppercase",
                          color: "var(--admin-ink-muted)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {logs.map((entry, idx) => {
                    const isOpen = expandedSeq === entry.seq;
                    return (
                      <Fragment key={entry.id}>
                        <tr
                          onClick={() => setExpandedSeq(isOpen ? null : entry.seq)}
                          style={{
                            cursor: "pointer",
                            borderBottom:
                              !isOpen && idx === logs.length - 1
                                ? "none"
                                : "1px solid var(--admin-border)",
                            background: isOpen ? "var(--admin-surface-muted)" : "transparent",
                          }}
                        >
                          <td className="admin-tabular" style={{ padding: "12px 14px", color: "var(--admin-ink-subtle)", whiteSpace: "nowrap" }}>
                            #{entry.seq}
                          </td>
                          <td style={{ padding: "12px 14px", fontWeight: 600 }}>
                            {entry.action}
                          </td>
                          <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                            {entry.entityType}
                          </td>
                          <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                            {entry.actorType}: {entry.actorId}
                          </td>
                          <td style={{ padding: "12px 14px", fontFamily: "ui-monospace, monospace", fontSize: 11.5 }}>
                            {entry.entityId}
                          </td>
                          <td className="admin-tabular" style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                            {entry.fiscalYear}
                          </td>
                          <td className="admin-tabular" style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                            {formatIstDateTime(entry.createdAt)}
                          </td>
                          <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                            <button
                              type="button"
                              className="admin-btn-outline"
                              style={{ height: 26, padding: "0 9px", fontSize: 11 }}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setExpandedSeq(isOpen ? null : entry.seq);
                              }}
                            >
                              {isOpen ? "Hide" : "Inspect"}
                            </button>
                          </td>
                        </tr>
                        {isOpen ? (
                          <tr
                            style={{
                              borderBottom:
                                idx === logs.length - 1
                                  ? "none"
                                  : "1px solid var(--admin-border)",
                              background: "var(--admin-bg)",
                            }}
                          >
                            <td colSpan={8} style={{ padding: "14px 18px" }}>
                              <div
                                style={{
                                  display: "grid",
                                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                                  gap: 10,
                                  marginBottom: 12,
                                  fontSize: 11.5,
                                }}
                              >
                                <div>
                                  <strong style={{ color: "var(--admin-ink-muted)" }}>Entry ID:</strong>{" "}
                                  <code>{entry.id}</code>
                                </div>
                                <div>
                                  <strong style={{ color: "var(--admin-ink-muted)" }}>Request ID:</strong>{" "}
                                  <code>{entry.requestId}</code>
                                </div>
                                <div style={{ gridColumn: "1 / -1", wordBreak: "break-all" }}>
                                  <strong style={{ color: "var(--admin-ink-muted)" }}>prevHash:</strong>{" "}
                                  <code>{entry.prevHash}</code>
                                </div>
                                <div style={{ gridColumn: "1 / -1", wordBreak: "break-all" }}>
                                  <strong style={{ color: "var(--admin-ink-muted)" }}>entryHash:</strong>{" "}
                                  <code>{entry.entryHash}</code>
                                </div>
                              </div>

                              <div
                                style={{
                                  display: "grid",
                                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                                  gap: 12,
                                }}
                              >
                                <div>
                                  <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-muted)", marginBottom: 4 }}>
                                    Before
                                  </div>
                                  <pre
                                    style={{
                                      margin: 0,
                                      padding: 10,
                                      borderRadius: 6,
                                      border: "1px solid var(--admin-border)",
                                      background: "#ffffff",
                                      fontSize: 11.5,
                                      overflowX: "auto",
                                      maxHeight: 260,
                                    }}
                                  >
                                    {prettyJson(entry.before)}
                                  </pre>
                                </div>
                                <div>
                                  <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-muted)", marginBottom: 4 }}>
                                    After
                                  </div>
                                  <pre
                                    style={{
                                      margin: 0,
                                      padding: 10,
                                      borderRadius: 6,
                                      border: "1px solid var(--admin-border)",
                                      background: "#ffffff",
                                      fontSize: 11.5,
                                      overflowX: "auto",
                                      maxHeight: 260,
                                    }}
                                  >
                                    {prettyJson(entry.after)}
                                  </pre>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Bar */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              fontSize: 12.5,
              color: "var(--admin-ink-subtle)",
            }}
          >
            <span className="admin-tabular">
              Showing {logs.length} {logs.length === 1 ? "entry" : "entries"}
              {hasMore ? " (older entries available)" : " (end of ledger)"}
            </span>
            {hasMore && nextCursor ? (
              <button
                type="button"
                className="admin-btn-outline"
                disabled={loadingMore}
                onClick={() => void handleLoadOlder()}
              >
                {loadingMore ? "Loading..." : "Load Older Entries"}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            className="admin-card"
            style={{
              padding: 14,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {(["", "CRITICAL", "HIGH", "WARN"] as const).map((sev) => (
                <button
                  key={sev || "ALL"}
                  type="button"
                  className={
                    securitySeverity === sev ? "admin-btn-primary" : "admin-btn-outline"
                  }
                  style={{ height: 32, padding: "0 12px", fontSize: 12 }}
                  onClick={() => void handleChangeSeverity(sev)}
                >
                  {sev || "ALL"}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span className="admin-badge admin-badge-danger">
                Critical: {securityData?.counts.critical ?? 0}
              </span>
              <span className="admin-badge admin-badge-danger">
                High: {securityData?.counts.high ?? 0}
              </span>
              <span className="admin-badge admin-badge-warn">
                Warn: {securityData?.counts.warn ?? 0}
              </span>
              <span className="admin-badge">
                Total: {securityData?.counts.total ?? 0}
              </span>
            </div>
          </div>

          {loadingSecurity && !securityData ? (
            <div className="admin-card" style={{ padding: 28, textAlign: "center", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
              Loading security events…
            </div>
          ) : (
            <DataTable
              headers={["Severity", "Event Kind", "Route", "Actor", "Request ID", "Details", "Time (IST)"]}
              emptyText="No security events recorded for this filter."
              rows={(securityData?.items ?? []).map((ev) => [
                <span key="s" className={severityBadgeClass(ev.severity)}>
                  {ev.severity}
                </span>,
                <strong key="k">{ev.eventKind}</strong>,
                ev.route ?? "—",
                ev.actorId ?? "—",
                <code key="r" style={{ fontSize: 11 }}>{ev.requestId}</code>,
                <code key="d" style={{ fontSize: 11 }} title={prettyJson(ev.details)}>
                  {compactDetails(ev.details)}
                </code>,
                formatIstDateTime(ev.createdAt),
              ])}
            />
          )}
        </div>
      )}
    </div>
  );
}
