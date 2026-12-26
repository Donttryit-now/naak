"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DataTable } from "../../../../components/data-grid/data-table";
import { InfoBar, InfoTip } from "../../../../components/ui/info-bar";
import { formatInrPaise } from "../../../../lib/config/api";
import type {
  AdminPricingOverviewResponse,
  PricingComplianceConfigRow,
  SpotSyncResponse,
} from "../types";

const POLL_INTERVAL_MS = 15_000;

interface ComplianceDraft {
  sellerLegalName: string;
  defaultSellerGstin: string;
  defaultSellerStateCode: string;
  indiaDutyPct: string;
  localBullionSpreadPct: string;
  minCostFloor999Rupees: string;
  maxStepChangePct: string;
  maxFeedDivergencePct: string;
  maxCodOrderRupees: string;
  panThresholdRupees: string;
  maxCashTenderRupees: string;
  hallmarkMandatoryWeightGrams: string;
}

function configToDraft(c: PricingComplianceConfigRow): ComplianceDraft {
  return {
    sellerLegalName: c.seller_legal_name,
    defaultSellerGstin: c.default_seller_gstin,
    defaultSellerStateCode: c.default_seller_state_code,
    indiaDutyPct: (c.india_duty_bps / 100).toFixed(2),
    localBullionSpreadPct: (c.local_bullion_spread_bps / 100).toFixed(2),
    minCostFloor999Rupees: (c.min_cost_floor_999_paise_per_gram / 100).toFixed(2),
    maxStepChangePct: (c.max_step_change_bps / 100).toFixed(2),
    maxFeedDivergencePct: (c.max_feed_divergence_bps / 100).toFixed(2),
    maxCodOrderRupees: String(Math.round(c.max_cod_order_paise / 100)),
    panThresholdRupees: String(Math.round(c.pan_threshold_paise / 100)),
    maxCashTenderRupees: String(Math.round(c.max_cash_tender_paise / 100)),
    hallmarkMandatoryWeightGrams: (c.hallmark_mandatory_weight_mg / 1000).toFixed(1),
  };
}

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
    hour12: true,
  });
}

function mulDivRound(num: number, mul: number, div: number): number {
  return Math.floor((num * mul + Math.floor(div / 2)) / div);
}

function parseRupeesToPaiseSafe(raw: string): number | null {
  const n = Number(raw.trim());
  if (!Number.isFinite(n) || n < 0) return null;
  const paise = Math.round(n * 100);
  return Number.isSafeInteger(paise) ? paise : null;
}

function parsePctToBpsSafe(raw: string): number | null {
  const n = Number(raw.trim());
  if (!Number.isFinite(n) || n < 0) return null;
  const bps = Math.round(n * 100);
  return Number.isSafeInteger(bps) ? bps : null;
}

function defaultDatetimeLocal(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function MetalRatesManager() {
  const [data, setData] = useState<AdminPricingOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSyncMs, setLastSyncMs] = useState<number | null>(null);

  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Spot sync state
  const [syncingSpot, setSyncingSpot] = useState(false);
  const [stepBlockedSync, setStepBlockedSync] = useState<SpotSyncResponse | null>(null);

  // Manual IBJA Lock state
  const [rateRupees, setRateRupees] = useState("");
  const [ttlMinutes, setTtlMinutes] = useState("480");
  const [useCustomPurities, setUseCustomPurities] = useState(false);
  const [custom990Rupees, setCustom990Rupees] = useState("");
  const [custom925Rupees, setCustom925Rupees] = useState("");
  const [stepUpPassword, setStepUpPassword] = useState("");
  const [lockingRate, setLockingRate] = useState(false);
  const [releasingLock, setReleasingLock] = useState(false);
  const [ibjaDirty, setIbjaDirty] = useState(false);

  // Compliance form draft state
  const [compDraft, setCompDraft] = useState<ComplianceDraft | null>(null);
  const [baselineDraft, setBaselineDraft] = useState<ComplianceDraft | null>(null);
  const [savingComp, setSavingComp] = useState(false);

  // GST HSN Schedule form state
  const [showAddTax, setShowAddTax] = useState(false);
  const [taxHsn, setTaxHsn] = useState("711311");
  const [taxSupplyKind, setTaxSupplyKind] = useState<"GOODS" | "JOB_WORK" | "SHIPPING">("GOODS");
  const [taxCgstPct, setTaxCgstPct] = useState("1.50");
  const [taxSgstPct, setTaxSgstPct] = useState("1.50");
  const [taxEffectiveFrom, setTaxEffectiveFrom] = useState(defaultDatetimeLocal);
  const [taxDescription, setTaxDescription] = useState("");
  const [savingTax, setSavingTax] = useState(false);

  const [resolvingAnomalyId, setResolvingAnomalyId] = useState<string | null>(null);

  const complianceDirty = useMemo(() => {
    if (!compDraft || !baselineDraft) return false;
    return JSON.stringify(compDraft) !== JSON.stringify(baselineDraft);
  }, [compDraft, baselineDraft]);

  const complianceDirtyRef = useRef(complianceDirty);
  complianceDirtyRef.current = complianceDirty;
  const ibjaDirtyRef = useRef(ibjaDirty);
  ibjaDirtyRef.current = ibjaDirty;

  const fetchOverview = useCallback(
    async (opts?: { silent?: boolean; forceSyncDrafts?: boolean }) => {
      if (!opts?.silent) {
        setRefreshing(true);
      }
      try {
        const res = await fetch("/admin/api/admin/pricing/overview", {
          cache: "no-store",
        });
        if (!res.ok) {
          if (!opts?.silent) {
            const b = (await res.json().catch(() => ({}))) as {
              error?: { message?: string };
            };
            setErrorMsg(
              b.error?.message ?? "Failed to load live silver rates and rules."
            );
          }
          return false;
        }
        const overview = (await res.json()) as AdminPricingOverviewResponse;
        setData(overview);

        if (
          overview.currentRate &&
          (opts?.forceSyncDrafts || !ibjaDirtyRef.current)
        ) {
          const r999 = (overview.currentRate.silver999PerGramPaise / 100).toFixed(2);
          setRateRupees(r999);
          setIbjaDirty(false);
        }

        if (overview.config) {
          const nextDraft = configToDraft(overview.config);
          if (opts?.forceSyncDrafts || !complianceDirtyRef.current) {
            setCompDraft(nextDraft);
            setBaselineDraft(nextDraft);
          } else {
            setBaselineDraft(nextDraft);
          }
        }

        setLastSyncMs(Date.now());
        return true;
      } catch {
        if (!opts?.silent) {
          setErrorMsg("Network error while syncing with Cloudflare D1.");
        }
        return false;
      } finally {
        setLoading(false);
        if (!opts?.silent) {
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    void fetchOverview({ forceSyncDrafts: true });
  }, [fetchOverview]);

  useEffect(() => {
    if (!autoRefresh) {
      return undefined;
    }
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchOverview({ silent: true });
      }
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchOverview({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoRefresh, fetchOverview]);

  // Live derived 999 / 990 / 925 paise preview
  const entered999Paise = parseRupeesToPaiseSafe(rateRupees);
  const derived990Paise =
    entered999Paise && entered999Paise > 0
      ? mulDivRound(entered999Paise, 990, 1000)
      : null;
  const derived925Paise =
    entered999Paise && entered999Paise > 0
      ? mulDivRound(entered999Paise, 925, 1000)
      : null;

  const minCostFloorPaise = data?.config?.min_cost_floor_999_paise_per_gram ?? 0;
  const isBelowCostFloor =
    entered999Paise !== null &&
    entered999Paise > 0 &&
    minCostFloorPaise > 0 &&
    entered999Paise < minCostFloorPaise;

  async function handleSyncSpotNow(bypassStepGuard: boolean) {
    setSyncingSpot(true);
    setStatusMsg("");
    setErrorMsg("");
    if (bypassStepGuard) {
      setStepBlockedSync(null);
    }
    try {
      const res = await fetch("/admin/api/admin/pricing/sync-now", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bypassStepGuard }),
      });
      const body = (await res.json().catch(() => ({}))) as SpotSyncResponse & {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "Live spot rate sync failed.");
        return;
      }
      if (body.published) {
        setStepBlockedSync(null);
        const obsStr = body.observed999PaisePerGram
          ? ` at ${formatInrPaise(body.observed999PaisePerGram)}/g (999 fine)`
          : "";
        setStatusMsg(
          `Live spot rate synced and published${obsStr}. Storefront cache purged.`
        );
        await fetchOverview({ silent: true, forceSyncDrafts: true });
      } else if (body.anomalyKinds.includes("MAX_STEP_EXCEEDED")) {
        setStepBlockedSync(body);
        setErrorMsg(
          `Circuit breaker paused sync (${body.anomalyKinds.join(", ")}). Observed 999 rate: ${
            body.observed999PaisePerGram
              ? `${formatInrPaise(body.observed999PaisePerGram)}/g`
              : "—"
          }. Review below to override or load into IBJA lock.`
        );
        await fetchOverview({ silent: true });
      } else {
        setStepBlockedSync(null);
        setErrorMsg(
          `Live sync did not publish (${body.anomalyKinds.join(", ") || "no healthy feed"}). Previous active rate stays live.`
        );
        await fetchOverview({ silent: true });
      }
    } catch {
      setErrorMsg("Network error while triggering live spot sync.");
    } finally {
      setSyncingSpot(false);
    }
  }

  async function handleLockIbja(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const p999 = parseRupeesToPaiseSafe(rateRupees);
    const ttl = Number.parseInt(ttlMinutes, 10);
    if (!p999 || p999 <= 0) {
      setErrorMsg("Enter a valid positive 999 silver rate in ₹/gram.");
      return;
    }
    if (!Number.isSafeInteger(ttl) || ttl < 5 || ttl > 1440) {
      setErrorMsg("Lock duration must be between 5 and 1440 minutes.");
      return;
    }

    const payload: Record<string, number> = {
      silver999PaisePerGram: p999,
      ttlMinutes: ttl,
    };
    if (useCustomPurities) {
      const p990 = parseRupeesToPaiseSafe(custom990Rupees);
      const p925 = parseRupeesToPaiseSafe(custom925Rupees);
      if (custom990Rupees.trim() && (!p990 || p990 <= 0)) {
        setErrorMsg("Enter a valid custom 990 rate or turn off custom overrides.");
        return;
      }
      if (custom925Rupees.trim() && (!p925 || p925 <= 0)) {
        setErrorMsg("Enter a valid custom 925 rate or turn off custom overrides.");
        return;
      }
      if (p990) payload.silver990PaisePerGram = p990;
      if (p925) payload.silver925PaisePerGram = p925;
    }

    setLockingRate(true);
    try {
      if (isBelowCostFloor && data?.isOwner && stepUpPassword.length > 0) {
        const stepRes = await fetch("/admin/api/admin/auth/step-up", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: stepUpPassword }),
        });
        const stepBody = (await stepRes.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        if (!stepRes.ok) {
          setErrorMsg(
            stepBody.error?.message ?? "Step-up password verification failed."
          );
          return;
        }
      }

      const res = await fetch("/admin/api/admin/pricing/ibja-lock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "IBJA rate lock failed.");
        return;
      }
      setStepUpPassword("");
      setStepBlockedSync(null);
      setIbjaDirty(false);
      setStatusMsg(
        `Locked manual IBJA 999 rate at ${formatInrPaise(p999)}/g for ${ttl} min. Edge cache & storefront purged.`
      );
      await fetchOverview({ silent: true, forceSyncDrafts: true });
    } catch {
      setErrorMsg("Network error while locking IBJA silver rate.");
    } finally {
      setLockingRate(false);
    }
  }

  async function handleReleaseLock() {
    if (
      !window.confirm(
        "Release the active manual IBJA lock? The current rate stays valid for checkout quotes until expiry, and automatic spot sync will resume."
      )
    ) {
      return;
    }
    setReleasingLock(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch("/admin/api/admin/pricing/release-lock", {
        method: "POST",
      });
      const body = (await res.json().catch(() => ({}))) as {
        released?: boolean;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "Failed to release manual lock.");
        return;
      }
      setStatusMsg(
        body.released
          ? "Manual IBJA lock released. Automatic spot sync can now update rates."
          : "No active manual lock found."
      );
      await fetchOverview({ silent: true });
    } catch {
      setErrorMsg("Network error while releasing lock.");
    } finally {
      setReleasingLock(false);
    }
  }

  async function handleSaveCompliance(e: React.FormEvent) {
    e.preventDefault();
    if (!compDraft) return;
    setStatusMsg("");
    setErrorMsg("");

    const indiaDutyBps = parsePctToBpsSafe(compDraft.indiaDutyPct);
    const localBullionSpreadBps = parsePctToBpsSafe(compDraft.localBullionSpreadPct);
    const minCostFloor = parseRupeesToPaiseSafe(compDraft.minCostFloor999Rupees);
    const maxStepChangeBps = parsePctToBpsSafe(compDraft.maxStepChangePct);
    const maxFeedDivergenceBps = parsePctToBpsSafe(compDraft.maxFeedDivergencePct);
    const maxCodOrderPaise = parseRupeesToPaiseSafe(compDraft.maxCodOrderRupees);
    const panThresholdPaise = parseRupeesToPaiseSafe(compDraft.panThresholdRupees);
    const maxCashTenderPaise = parseRupeesToPaiseSafe(compDraft.maxCashTenderRupees);
    const hallmarkGrams = Number(compDraft.hallmarkMandatoryWeightGrams.trim());
    const hallmarkMandatoryWeightMg = Number.isFinite(hallmarkGrams) && hallmarkGrams >= 0
      ? Math.round(hallmarkGrams * 1000)
      : null;

    if (
      indiaDutyBps === null ||
      localBullionSpreadBps === null ||
      minCostFloor === null ||
      maxStepChangeBps === null ||
      maxFeedDivergenceBps === null ||
      maxCodOrderPaise === null ||
      panThresholdPaise === null ||
      maxCashTenderPaise === null ||
      hallmarkMandatoryWeightMg === null
    ) {
      setErrorMsg("Please check that all numeric compliance values are valid.");
      return;
    }

    setSavingComp(true);
    try {
      const res = await fetch("/admin/api/admin/pricing/compliance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellerLegalName: compDraft.sellerLegalName.trim(),
          defaultSellerGstin: compDraft.defaultSellerGstin.trim().toUpperCase(),
          defaultSellerStateCode: compDraft.defaultSellerStateCode.trim(),
          indiaDutyBps,
          localBullionSpreadBps,
          minCostFloor999PaisePerGram: minCostFloor,
          maxStepChangeBps,
          maxFeedDivergenceBps,
          maxCodOrderPaise,
          panThresholdPaise,
          maxCashTenderPaise,
          hallmarkMandatoryWeightMg,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "Failed to update compliance rules.");
        return;
      }
      setStatusMsg(
        `Compliance rules saved live (Max COD cap: ${formatInrPaise(maxCodOrderPaise)} now enforced in checkout & shipping).`
      );
      await fetchOverview({ silent: true, forceSyncDrafts: true });
    } catch {
      setErrorMsg("Network error while saving compliance rules.");
    } finally {
      setSavingComp(false);
    }
  }

  async function handleAddTaxSchedule(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    const cgstBps = parsePctToBpsSafe(taxCgstPct);
    const sgstBps = parsePctToBpsSafe(taxSgstPct);
    if (cgstBps === null || sgstBps === null) {
      setErrorMsg("Enter valid CGST % and SGST % values.");
      return;
    }
    const igstBps = cgstBps + sgstBps;
    const effIso = new Date(taxEffectiveFrom).toISOString();

    setSavingTax(true);
    try {
      const res = await fetch("/admin/api/admin/pricing/tax-schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hsnCode: taxHsn.trim(),
          supplyKind: taxSupplyKind,
          cgstBps,
          sgstBps,
          igstBps,
          effectiveFrom: effIso,
          effectiveUntil: null,
          description: taxDescription.trim(),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "Failed to create GST HSN schedule.");
        return;
      }
      setStatusMsg(`Added GST HSN schedule ${taxHsn.trim()} (${(igstBps / 100).toFixed(2)}% IGST).`);
      setTaxDescription("");
      setShowAddTax(false);
      await fetchOverview({ silent: true });
    } catch {
      setErrorMsg("Network error while creating GST HSN schedule.");
    } finally {
      setSavingTax(false);
    }
  }

  async function handleResolveAnomaly(anomalyId: string) {
    setResolvingAnomalyId(anomalyId);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const res = await fetch(
        `/admin/api/admin/pricing/anomalies/${encodeURIComponent(anomalyId)}/resolve`,
        { method: "POST" }
      );
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(body.error?.message ?? "Failed to resolve anomaly.");
        return;
      }
      setStatusMsg("Rate feed anomaly marked resolved and recorded in audit log.");
      await fetchOverview({ silent: true });
    } catch {
      setErrorMsg("Network error while resolving anomaly.");
    } finally {
      setResolvingAnomalyId(null);
    }
  }

  function loadRateIntoIbja(paise: number) {
    setRateRupees((paise / 100).toFixed(2));
    setIbjaDirty(true);
    setStatusMsg(`Loaded ${formatInrPaise(paise)}/g into the Manual IBJA Lock form below.`);
  }

  const rate = data?.currentRate ?? null;
  const computedIgstPreview = (
    ((parsePctToBpsSafe(taxCgstPct) ?? 0) + (parsePctToBpsSafe(taxSgstPct) ?? 0)) / 100
  ).toFixed(2);
  const nowMs = Date.now();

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
              Silver Rates &amp; Bullion Rules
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
            Control live Indian 999/990/925 silver rates, IBJA locks, import duty, bullion spread, circuit breakers, and GST rules.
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
            onClick={() => void fetchOverview()}
          >
            {refreshing ? "Syncing..." : "Refresh Now"}
          </button>
          <button
            type="button"
            className="admin-btn-primary"
            style={{ height: 34 }}
            disabled={syncingSpot}
            onClick={() => void handleSyncSpotNow(false)}
          >
            {syncingSpot ? "Fetching Spot..." : "Sync Live Spot Now"}
          </button>
        </div>
      </div>

      <InfoBar
        title="How ₹0/month Automatic Indian Pricing Works"
        description={`Your backend automatically fetches live XAG/INR spot (${
          data?.feedStatus.primaryConfigured
            ? "MetalpriceAPI primary + keyless Secondary failover"
            : "keyless ₹0 Secondary Spot feed"
        }) every ${Math.round((data?.feedStatus.minIntervalMs ?? 28_800_000) / 3_600_000)}h, applies India Import Duty + Local Bullion Spread, and enforces a 3-switch circuit breaker. Locking an IBJA rate pauses auto-sync until expiry or manual release.`}
        affects={["Every Product Price", "Checkout Quote Lock", "GST Invoice Values"]}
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

      {stepBlockedSync && stepBlockedSync.observed999PaisePerGram ? (
        <div
          className="admin-card"
          style={{
            padding: "12px 16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            borderColor: "var(--admin-warn-border)",
            background: "var(--admin-warn-bg)",
          }}
        >
          <span style={{ fontSize: 12.5, color: "var(--admin-warn-ink)", fontWeight: 500 }}>
            Live spot observed <strong>{formatInrPaise(stepBlockedSync.observed999PaisePerGram)}/g</strong> (999), which exceeded the configured max step jump %.
          </span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="admin-btn-primary"
              style={{ height: 32 }}
              disabled={syncingSpot}
              onClick={() => void handleSyncSpotNow(true)}
            >
              Override Step Guard &amp; Publish
            </button>
            <button
              type="button"
              className="admin-btn-outline"
              style={{ height: 32 }}
              onClick={() => loadRateIntoIbja(stepBlockedSync.observed999PaisePerGram!)}
            >
              Load into IBJA Lock
            </button>
          </div>
        </div>
      ) : null}

      {/* 4 Live Silver Rate Cards */}
      {loading && !data ? (
        <div className="admin-card" style={{ padding: 28, textAlign: "center", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Loading live silver rates and statutory compliance rules…
        </div>
      ) : rate ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
          <div className="admin-card" style={{ padding: 18 }}>
            <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              999 Fine Silver / g
            </div>
            <div className="admin-tabular" style={{ fontSize: 25, fontWeight: 600, marginTop: 6 }}>
              {formatInrPaise(rate.silver999PerGramPaise)}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)", marginTop: 4 }}>
              Duty {(rate.appliedDutyBps / 100).toFixed(2)}% + Spread {(rate.appliedSpreadBps / 100).toFixed(2)}%
            </div>
          </div>

          <div className="admin-card" style={{ padding: 18 }}>
            <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              990 Pure Silver / g
            </div>
            <div className="admin-tabular" style={{ fontSize: 25, fontWeight: 600, marginTop: 6 }}>
              {formatInrPaise(rate.silver990PerGramPaise)}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)", marginTop: 4 }}>
              Derived integer paise rate
            </div>
          </div>

          <div className="admin-card" style={{ padding: 18 }}>
            <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              925 Sterling / g
            </div>
            <div className="admin-tabular" style={{ fontSize: 25, fontWeight: 600, marginTop: 6 }}>
              {formatInrPaise(rate.silver925PerGramPaise)}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)", marginTop: 4 }}>
              Used for 925 jewellery quotes
            </div>
          </div>

          <div className="admin-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 11, color: "var(--admin-ink-subtle)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Active Source
              </span>
              <span className={rate.isFresh ? "admin-badge admin-badge-ok" : "admin-badge admin-badge-warn"}>
                {rate.isFresh ? "LIVE" : "EXPIRED"}
              </span>
            </div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>
              {rate.source}
              {rate.isManualLock ? " (LOCKED)" : ""}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
              Until {formatIstDateTime(rate.validUntil)} IST
            </div>
            {rate.isManualLock && rate.isFresh ? (
              <button
                type="button"
                className="admin-btn-outline"
                style={{ height: 28, marginTop: 4, width: "fit-content" }}
                disabled={releasingLock}
                onClick={() => void handleReleaseLock()}
              >
                {releasingLock ? "Releasing..." : "Release Manual Lock"}
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="admin-card" style={{ padding: 20, fontSize: 13, color: "var(--admin-warn-ink)", background: "var(--admin-warn-bg)", borderColor: "var(--admin-warn-border)" }}>
          No silver rate snapshot exists in D1 yet. Click <strong>Sync Live Spot Now</strong> or lock a manual IBJA rate below.
        </div>
      )}

      {/* Manual IBJA Rate Lock Card */}
      <form
        onSubmit={(e) => void handleLockIbja(e)}
        className="admin-card"
        style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Manual IBJA Rate Lock</h2>
            {ibjaDirty ? <span className="admin-badge admin-badge-warn">Unsaved rate draft</span> : null}
          </div>
          {derived990Paise && derived925Paise ? (
            <span className="admin-tabular" style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>
              Auto-preview → 990: <strong>{formatInrPaise(derived990Paise)}/g</strong> · 925:{" "}
              <strong>{formatInrPaise(derived925Paise)}/g</strong>
            </span>
          ) : null}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span>
              IBJA 999 Silver Rate (₹/gram){" "}
              <InfoTip text="Automatically computes 990 (×0.990) and 925 (×0.925) rates with exact integer rounding." />
            </span>
            <input
              type="text"
              inputMode="decimal"
              required
              placeholder="137.54"
              value={rateRupees}
              onChange={(e) => {
                setRateRupees(e.target.value);
                setIbjaDirty(true);
              }}
              className="admin-input"
              style={{ width: 170 }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span>Lock Duration (min)</span>
            <input
              type="number"
              min={5}
              max={1440}
              required
              value={ttlMinutes}
              onChange={(e) => setTtlMinutes(e.target.value)}
              className="admin-input"
              style={{ width: 130 }}
            />
          </label>

          <div style={{ display: "flex", gap: 6, alignItems: "center", paddingBottom: 4 }}>
            {[
              { label: "1h", val: "60" },
              { label: "4h", val: "240" },
              { label: "8h", val: "480" },
              { label: "24h", val: "1440" },
            ].map((p) => (
              <button
                key={p.val}
                type="button"
                className={ttlMinutes === p.val ? "admin-btn-primary" : "admin-btn-outline"}
                style={{ height: 32, padding: "0 10px", fontSize: 11.5 }}
                onClick={() => setTtlMinutes(p.val)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, paddingBottom: 8 }}>
            <input
              type="checkbox"
              checked={useCustomPurities}
              onChange={(e) => {
                const checked = e.target.checked;
                setUseCustomPurities(checked);
                if (checked && derived990Paise && derived925Paise) {
                  setCustom990Rupees((derived990Paise / 100).toFixed(2));
                  setCustom925Rupees((derived925Paise / 100).toFixed(2));
                }
              }}
            />
            Custom 990 / 925 overrides
          </label>
        </div>

        {useCustomPurities ? (
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Custom 990 Rate (₹/g)</span>
              <input
                type="text"
                inputMode="decimal"
                value={custom990Rupees}
                onChange={(e) => setCustom990Rupees(e.target.value)}
                className="admin-input"
                style={{ width: 170 }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Custom 925 Rate (₹/g)</span>
              <input
                type="text"
                inputMode="decimal"
                value={custom925Rupees}
                onChange={(e) => setCustom925Rupees(e.target.value)}
                className="admin-input"
                style={{ width: 170 }}
              />
            </label>
          </div>
        ) : null}

        {isBelowCostFloor ? (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: 8,
              border: "1px solid var(--admin-warn-border)",
              background: "var(--admin-warn-bg)",
              color: "var(--admin-warn-ink)",
              fontSize: 12.5,
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              alignItems: "center",
            }}
          >
            <span>
              <strong>Below cost floor ({formatInrPaise(minCostFloorPaise)}/g):</strong>{" "}
              {data?.isOwner
                ? "Enter your OWNER password for fresh step-up verification to unlock this lock."
                : "Only an OWNER with fresh step-up auth can lock a rate below the cost floor."}
            </span>
            {data?.isOwner ? (
              <input
                type="password"
                autoComplete="current-password"
                placeholder="OWNER password for step-up"
                value={stepUpPassword}
                onChange={(e) => setStepUpPassword(e.target.value)}
                className="admin-input"
                style={{ width: 220, height: 32 }}
              />
            ) : null}
          </div>
        ) : null}

        <div>
          <button
            type="submit"
            className="admin-btn-primary"
            disabled={lockingRate || (isBelowCostFloor && !data?.isOwner)}
          >
            {lockingRate
              ? "Locking..."
              : isBelowCostFloor && data?.isOwner && stepUpPassword
                ? "Verify Step-Up & Lock IBJA Rate"
                : "Lock Manual IBJA Rate"}
          </button>
        </div>
      </form>

      {/* Indian Bullion & Statutory Compliance Rules Form */}
      {compDraft ? (
        <form
          onSubmit={(e) => void handleSaveCompliance(e)}
          className="admin-card"
          style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
                Indian Bullion &amp; Statutory Compliance Rules
              </h2>
              {complianceDirty ? (
                <span className="admin-badge admin-badge-warn">Unsaved changes</span>
              ) : null}
            </div>
            {data?.config?.updated_at_ms ? (
              <span style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
                Last updated {formatIstDateTime(data.config.updated_at_ms)} IST
              </span>
            ) : null}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Seller Legal Name</span>
              <input
                value={compDraft.sellerLegalName}
                onChange={(e) => setCompDraft({ ...compDraft, sellerLegalName: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Seller GSTIN</span>
              <input
                value={compDraft.defaultSellerGstin}
                onChange={(e) => setCompDraft({ ...compDraft, defaultSellerGstin: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Seller State Code (2-digit)</span>
              <input
                maxLength={2}
                value={compDraft.defaultSellerStateCode}
                onChange={(e) => setCompDraft({ ...compDraft, defaultSellerStateCode: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Import Duty (%) <InfoTip text="India customs duty applied over global spot (e.g. 6.00%)." /></span>
              <input
                type="text"
                inputMode="decimal"
                value={compDraft.indiaDutyPct}
                onChange={(e) => setCompDraft({ ...compDraft, indiaDutyPct: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Local Bullion Spread (%) <InfoTip text="Regional bullion desk premium over landed spot (e.g. 1.50%)." /></span>
              <input
                type="text"
                inputMode="decimal"
                value={compDraft.localBullionSpreadPct}
                onChange={(e) => setCompDraft({ ...compDraft, localBullionSpreadPct: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Min Cost Floor 999 (₹/g) <InfoTip text="Circuit breaker rejects automated feeds below this price." /></span>
              <input
                type="text"
                inputMode="decimal"
                value={compDraft.minCostFloor999Rupees}
                onChange={(e) => setCompDraft({ ...compDraft, minCostFloor999Rupees: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Max Step Change (%) <InfoTip text="Auto-sync pauses if silver jumps more than this % in one tick." /></span>
              <input
                type="text"
                inputMode="decimal"
                value={compDraft.maxStepChangePct}
                onChange={(e) => setCompDraft({ ...compDraft, maxStepChangePct: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Max Feed Divergence (%) <InfoTip text="Circuit breaker pauses sync if primary & secondary spot diverge beyond this %." /></span>
              <input
                type="text"
                inputMode="decimal"
                value={compDraft.maxFeedDivergencePct}
                onChange={(e) => setCompDraft({ ...compDraft, maxFeedDivergencePct: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>
                Max Insured COD Order (₹){" "}
                <InfoTip text="Live-enforced directly in checkout readiness, shipping serviceability, and Operations Overview." />
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={compDraft.maxCodOrderRupees}
                onChange={(e) => setCompDraft({ ...compDraft, maxCodOrderRupees: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>PAN KYC Threshold (₹) <InfoTip text="Indian statutory threshold requiring buyer PAN (standard ₹2,00,000)." /></span>
              <input
                type="text"
                inputMode="numeric"
                value={compDraft.panThresholdRupees}
                onChange={(e) => setCompDraft({ ...compDraft, panThresholdRupees: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Max Cash Tender (₹)</span>
              <input
                type="text"
                inputMode="numeric"
                value={compDraft.maxCashTenderRupees}
                onChange={(e) => setCompDraft({ ...compDraft, maxCashTenderRupees: e.target.value })}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>BIS Hallmark Min Weight (g)</span>
              <input
                type="text"
                inputMode="decimal"
                value={compDraft.hallmarkMandatoryWeightGrams}
                onChange={(e) => setCompDraft({ ...compDraft, hallmarkMandatoryWeightGrams: e.target.value })}
                className="admin-input"
              />
            </label>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <button
              type="submit"
              className="admin-btn-primary"
              disabled={savingComp || !complianceDirty}
            >
              {savingComp ? "Saving..." : "Save Compliance Rules"}
            </button>
            {complianceDirty && baselineDraft ? (
              <button
                type="button"
                className="admin-btn-outline"
                style={{ height: 38 }}
                onClick={() => setCompDraft(baselineDraft)}
              >
                Reset
              </button>
            ) : null}
          </div>
        </form>
      ) : null}

      {/* GST HSN Schedules + Add Form */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>GST HSN Schedules</h2>
          <button
            type="button"
            className="admin-btn-outline"
            style={{ height: 32 }}
            onClick={() => setShowAddTax((v) => !v)}
          >
            {showAddTax ? "Close" : "+ Add GST HSN Schedule"}
          </button>
        </div>

        {showAddTax ? (
          <form
            onSubmit={(e) => void handleAddTaxSchedule(e)}
            className="admin-card"
            style={{
              padding: 16,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 10,
              alignItems: "end",
            }}
          >
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>HSN Code (4–8 digits)</span>
              <input required pattern="[0-9]{4,8}" value={taxHsn} onChange={(e) => setTaxHsn(e.target.value)} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Supply Kind</span>
              <select value={taxSupplyKind} onChange={(e) => setTaxSupplyKind(e.target.value as "GOODS" | "JOB_WORK" | "SHIPPING")} className="admin-input">
                <option value="GOODS">GOODS</option>
                <option value="JOB_WORK">JOB_WORK</option>
                <option value="SHIPPING">SHIPPING</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>CGST (%)</span>
              <input type="text" inputMode="decimal" required value={taxCgstPct} onChange={(e) => setTaxCgstPct(e.target.value)} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>SGST (%)</span>
              <input type="text" inputMode="decimal" required value={taxSgstPct} onChange={(e) => setTaxSgstPct(e.target.value)} className="admin-input" />
            </label>
            <div style={{ fontSize: 12, paddingBottom: 10, color: "var(--admin-ink-subtle)" }}>
              IGST (auto): <strong>{computedIgstPreview}%</strong>
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Effective From</span>
              <input type="datetime-local" required value={taxEffectiveFrom} onChange={(e) => setTaxEffectiveFrom(e.target.value)} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, gridColumn: "1 / -1" }}>
              <span>Description</span>
              <input required minLength={3} maxLength={200} placeholder="e.g. Silver Jewellery 3% GST (1.5% CGST + 1.5% SGST)" value={taxDescription} onChange={(e) => setTaxDescription(e.target.value)} className="admin-input" />
            </label>
            <button type="submit" className="admin-btn-primary" disabled={savingTax}>
              {savingTax ? "Adding..." : "Save Schedule"}
            </button>
          </form>
        ) : null}

        <DataTable
          headers={["HSN", "Supply Kind", "CGST %", "SGST %", "IGST %", "Effective From", "Description"]}
          rows={(data?.taxSchedules ?? []).map((t) => [
            <strong key="h">{t.hsn_code}</strong>,
            t.supply_kind,
            `${(t.cgst_bps / 100).toFixed(2)}%`,
            `${(t.sgst_bps / 100).toFixed(2)}%`,
            `${(t.igst_bps / 100).toFixed(2)}%`,
            formatIstDateTime(t.effective_from_ms),
            t.description,
          ])}
        />
      </section>

      {/* Recent Rate Snapshots */}
      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Recent Rate Snapshots</h2>
        <DataTable
          headers={["Source", "999 / g", "990 / g", "925 / g", "Duty + Spread", "Lock", "Status", "Created (IST)", "Valid Until (IST)"]}
          rows={(data?.snapshots ?? []).map((s) => {
            const isActive = s.effective_from_ms <= nowMs && s.valid_until_ms > nowMs;
            return [
              <strong key="src">{s.source}</strong>,
              formatInrPaise(s.silver_999_paise_per_gram),
              formatInrPaise(s.silver_990_paise_per_gram),
              formatInrPaise(s.silver_925_paise_per_gram),
              `${(s.applied_duty_bps / 100).toFixed(2)}% + ${(s.applied_spread_bps / 100).toFixed(2)}%`,
              s.is_manual_lock === 1 ? (
                <span key="l" className="admin-badge admin-badge-warn">LOCKED</span>
              ) : (
                "AUTO"
              ),
              <span key="st" className={isActive ? "admin-badge admin-badge-ok" : "admin-badge"}>
                {isActive ? "ACTIVE" : "EXPIRED"}
              </span>,
              formatIstDateTime(s.created_at_ms),
              formatIstDateTime(s.valid_until_ms),
            ];
          })}
        />
      </section>

      {/* Quarantined Rate Feed Anomalies */}
      {(data?.anomalies?.length ?? 0) > 0 ? (
        <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Quarantined Rate Feed Anomalies</h2>
          <DataTable
            headers={["Feed", "Kind", "Observed 999", "Reference 999", "Deviation", "Status", "Time (IST)", "Actions"]}
            rows={(data?.anomalies ?? []).map((a) => [
              a.feed_source,
              <strong key="k">{a.anomaly_kind}</strong>,
              a.observed_999_paise_per_gram
                ? formatInrPaise(a.observed_999_paise_per_gram)
                : "—",
              a.reference_999_paise_per_gram
                ? formatInrPaise(a.reference_999_paise_per_gram)
                : "—",
              a.deviation_bps ? `${(a.deviation_bps / 100).toFixed(2)}%` : "—",
              a.resolved_by_staff_id ? (
                <span key="st" className="admin-badge admin-badge-ok">
                  Resolved
                </span>
              ) : (
                <span key="st" className="admin-badge admin-badge-danger">
                  Open
                </span>
              ),
              formatIstDateTime(a.created_at_ms),
              <div key="act" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {a.observed_999_paise_per_gram ? (
                  <button
                    type="button"
                    className="admin-btn-outline"
                    style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                    onClick={() => loadRateIntoIbja(a.observed_999_paise_per_gram!)}
                  >
                    Load IBJA
                  </button>
                ) : null}
                {!a.resolved_by_staff_id ? (
                  <button
                    type="button"
                    className="admin-btn-outline"
                    style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                    disabled={resolvingAnomalyId === a.id}
                    onClick={() => void handleResolveAnomaly(a.id)}
                  >
                    {resolvingAnomalyId === a.id ? "..." : "Resolve"}
                  </button>
                ) : null}
              </div>,
            ])}
          />
        </section>
      ) : null}
    </div>
  );
}
