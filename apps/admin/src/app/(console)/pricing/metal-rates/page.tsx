"use client";

import { useEffect, useState } from "react";
import type { CurrentMetalRateResponse } from "@silver/api-contracts";
import { DataTable } from "../../../../components/data-grid/data-table";
import { InfoBar, InfoTip } from "../../../../components/ui/info-bar";
import { formatInrPaise } from "../../../../lib/config/api";

interface ComplianceRow {
  seller_legal_name: string;
  default_seller_gstin: string;
  default_seller_state_code: string;
  india_duty_bps: number;
  local_bullion_spread_bps: number;
  min_cost_floor_999_paise_per_gram: number;
  max_step_change_bps: number;
  max_feed_divergence_bps: number;
  max_cod_order_paise: number;
  pan_threshold_paise: number;
  max_cash_tender_paise: number;
  hallmark_mandatory_weight_mg: number;
}

export default function AdminMetalRatesPage() {
  const [rate, setRate] = useState<CurrentMetalRateResponse | null>(null);
  const [rateRupees, setRateRupees] = useState("137.54");
  const [ttlMinutes, setTtlMinutes] = useState("480");
  const [comp, setComp] = useState<ComplianceRow | null>(null);
  const [taxSchedules, setTaxSchedules] = useState<Array<Record<string, unknown>>>([]);
  const [snapshots, setSnapshots] = useState<Array<Record<string, unknown>>>([]);
  const [anomalies, setAnomalies] = useState<Array<Record<string, unknown>>>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    const [rRes, cRes, hRes] = await Promise.all([
      fetch("/admin/api/admin/pricing/ibja-lock", { cache: "no-store" }),
      fetch("/admin/api/admin/pricing/compliance", { cache: "no-store" }),
      fetch("/admin/api/admin/pricing/history", { cache: "no-store" }),
    ]);
    if (rRes.ok) {
      const rData = (await rRes.json()) as CurrentMetalRateResponse;
      setRate(rData);
      setRateRupees(String((rData.silver999PerGram.amountMinor / 100).toFixed(2)));
    }
    if (cRes.ok) {
      const cData = (await cRes.json()) as { config?: ComplianceRow; taxSchedules?: Array<Record<string, unknown>> };
      if (cData.config) setComp(cData.config);
      setTaxSchedules(cData.taxSchedules ?? []);
    }
    if (hRes.ok) {
      const hData = (await hRes.json()) as { snapshots?: Array<Record<string, unknown>>; anomalies?: Array<Record<string, unknown>> };
      setSnapshots(hData.snapshots ?? []);
      setAnomalies(hData.anomalies ?? []);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleLock(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr("");
    const res = await fetch("/admin/api/admin/pricing/ibja-lock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        silver999PaisePerGram: Math.round(Number(rateRupees) * 100),
        ttlMinutes: Number.parseInt(ttlMinutes, 10),
      }),
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(body.error?.message ?? "Rate lock failed."); return; }
    setMsg(`Locked 999 Silver rate at ₹${Number(rateRupees).toFixed(2)}/g.`);
    await load();
  }

  async function saveCompliance(e: React.FormEvent) {
    e.preventDefault();
    if (!comp) return;
    setMsg(""); setErr("");
    const res = await fetch("/admin/api/admin/pricing/compliance", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sellerLegalName: comp.seller_legal_name,
        defaultSellerGstin: comp.default_seller_gstin,
        defaultSellerStateCode: comp.default_seller_state_code,
        indiaDutyBps: Number(comp.india_duty_bps),
        localBullionSpreadBps: Number(comp.local_bullion_spread_bps),
        minCostFloor999PaisePerGram: Number(comp.min_cost_floor_999_paise_per_gram),
        maxStepChangeBps: Number(comp.max_step_change_bps),
        maxFeedDivergenceBps: Number(comp.max_feed_divergence_bps),
        maxCodOrderPaise: Number(comp.max_cod_order_paise),
        panThresholdPaise: Number(comp.pan_threshold_paise),
        maxCashTenderPaise: Number(comp.max_cash_tender_paise),
        hallmarkMandatoryWeightMg: Number(comp.hallmark_mandatory_weight_mg),
      }),
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(body.error?.message ?? "Failed to update compliance rules."); return; }
    setMsg("Indian bullion pricing & compliance rules updated live.");
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Silver Rates &amp; Bullion Rules</h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Control live Indian 999/990/925 silver rates, IBJA locks, import duty, bullion spread, circuit breakers, and GST rules.
        </p>
      </div>

      <InfoBar
        title="How ₹0/month Automatic Indian Pricing Works"
        description="Your backend automatically fetches global XAG/INR spot every 8 hours, applies your India Import Duty + Local Bullion Spread below, and runs a 3-switch circuit breaker (cost floor, max jump %, feed divergence %). Locking an IBJA rate manually pauses auto-sync until expiry."
        affects={["Every Product Price", "Checkout Quote Lock", "GST Invoice Values"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      {rate ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
          <div className="admin-card" style={{ padding: 18 }}>
            <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)", textTransform: "uppercase" }}>999 Fine Silver / g</div>
            <div className="admin-tabular" style={{ fontSize: 24, fontWeight: 600, marginTop: 6 }}>{formatInrPaise(rate.silver999PerGram.amountMinor)}</div>
          </div>
          <div className="admin-card" style={{ padding: 18 }}>
            <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)", textTransform: "uppercase" }}>990 Pure Silver / g</div>
            <div className="admin-tabular" style={{ fontSize: 24, fontWeight: 600, marginTop: 6 }}>{formatInrPaise(rate.silver990PerGram.amountMinor)}</div>
          </div>
          <div className="admin-card" style={{ padding: 18 }}>
            <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)", textTransform: "uppercase" }}>925 Sterling / g</div>
            <div className="admin-tabular" style={{ fontSize: 24, fontWeight: 600, marginTop: 6 }}>{formatInrPaise(rate.silver925PerGram.amountMinor)}</div>
          </div>
          <div className="admin-card" style={{ padding: 18 }}>
            <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)", textTransform: "uppercase" }}>Active Source</div>
            <div style={{ fontSize: 14, fontWeight: 600, marginTop: 8 }}>{rate.source}</div>
            <div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)", marginTop: 4 }}>
              Until {new Date(rate.validUntil).toLocaleString("en-IN")}
            </div>
          </div>
        </div>
      ) : null}

      <form onSubmit={(e) => void handleLock(e)} className="admin-card" style={{ padding: 20, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
          <span>IBJA 999 Silver Rate (₹/gram) <InfoTip text="Automatically computes 990 (×0.990) and 925 (×0.925) rates with exact integer rounding." /></span>
          <input type="number" step="0.01" required value={rateRupees} onChange={(e) => setRateRupees(e.target.value)} className="admin-input" />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
          <span>Lock Duration (minutes)</span>
          <input type="number" min={5} max={1440} required value={ttlMinutes} onChange={(e) => setTtlMinutes(e.target.value)} className="admin-input" />
        </label>
        <button type="submit" className="admin-btn-primary">Lock Manual IBJA Rate</button>
      </form>

      {comp ? (
        <form onSubmit={(e) => void saveCompliance(e)} className="admin-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Indian Bullion &amp; Statutory Compliance Rules</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Seller Legal Name</span>
              <input value={comp.seller_legal_name} onChange={(e) => setComp({ ...comp, seller_legal_name: e.target.value })} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Seller GSTIN</span>
              <input value={comp.default_seller_gstin} onChange={(e) => setComp({ ...comp, default_seller_gstin: e.target.value })} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Import Duty (%) <InfoTip text="India customs duty applied over global spot (e.g. 6.00%)." /></span>
              <input type="number" step="0.01" value={(comp.india_duty_bps / 100).toFixed(2)} onChange={(e) => setComp({ ...comp, india_duty_bps: Math.round(Number(e.target.value) * 100) })} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Local Bullion Spread (%) <InfoTip text="Regional Zaveri Bazaar / bullion desk premium over landed spot (e.g. 1.50%)." /></span>
              <input type="number" step="0.01" value={(comp.local_bullion_spread_bps / 100).toFixed(2)} onChange={(e) => setComp({ ...comp, local_bullion_spread_bps: Math.round(Number(e.target.value) * 100) })} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Min Cost Floor 999 (₹/g) <InfoTip text="Circuit breaker rejects any automated feed below this price." /></span>
              <input type="number" step="0.01" value={(comp.min_cost_floor_999_paise_per_gram / 100).toFixed(2)} onChange={(e) => setComp({ ...comp, min_cost_floor_999_paise_per_gram: Math.round(Number(e.target.value) * 100) })} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Max Step Change (%) <InfoTip text="Auto-sync pauses if silver jumps more than this % in one tick." /></span>
              <input type="number" step="0.01" value={(comp.max_step_change_bps / 100).toFixed(2)} onChange={(e) => setComp({ ...comp, max_step_change_bps: Math.round(Number(e.target.value) * 100) })} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Max Insured COD Order (₹)</span>
              <input type="number" value={Math.round(comp.max_cod_order_paise / 100)} onChange={(e) => setComp({ ...comp, max_cod_order_paise: Math.round(Number(e.target.value) * 100) })} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>PAN KYC Threshold (₹) <InfoTip text="Indian statutory threshold requiring buyer PAN (standard ₹2,00,000)." /></span>
              <input type="number" value={Math.round(comp.pan_threshold_paise / 100)} onChange={(e) => setComp({ ...comp, pan_threshold_paise: Math.round(Number(e.target.value) * 100) })} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>BIS Hallmark Min Weight (g)</span>
              <input type="number" step="0.1" value={(comp.hallmark_mandatory_weight_mg / 1000).toFixed(1)} onChange={(e) => setComp({ ...comp, hallmark_mandatory_weight_mg: Math.round(Number(e.target.value) * 1000) })} className="admin-input" />
            </label>
          </div>
          <button type="submit" className="admin-btn-primary" style={{ width: "fit-content" }}>Save Compliance Rules</button>
        </form>
      ) : null}

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>GST HSN Schedules</h2>
        <DataTable
          headers={["HSN", "Supply Kind", "CGST %", "SGST %", "IGST %", "Description"]}
          rows={taxSchedules.map((t) => [
            String(t.hsn_code), String(t.supply_kind),
            `${(Number(t.cgst_bps) / 100).toFixed(2)}%`,
            `${(Number(t.sgst_bps) / 100).toFixed(2)}%`,
            `${(Number(t.igst_bps) / 100).toFixed(2)}%`,
            String(t.description ?? ""),
          ])}
        />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Recent Rate Snapshots</h2>
        <DataTable
          headers={["Source", "999 / g", "990 / g", "925 / g", "Manual Lock", "Created"]}
          rows={snapshots.map((s) => [
            String(s.source),
            formatInrPaise(Number(s.silver_999_paise_per_gram)),
            formatInrPaise(Number(s.silver_990_paise_per_gram)),
            formatInrPaise(Number(s.silver_925_paise_per_gram)),
            Number(s.is_manual_lock) === 1 ? "YES" : "NO",
            new Date(Number(s.created_at_ms)).toLocaleString("en-IN"),
          ])}
        />
      </section>

      {anomalies.length > 0 ? (
        <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Quarantined Rate Feed Anomalies</h2>
          <DataTable
            headers={["Feed", "Kind", "Observed 999", "Reference 999", "Deviation", "Time"]}
            rows={anomalies.map((a) => [
              String(a.feed_source), String(a.anomaly_kind),
              a.observed_999_paise_per_gram ? formatInrPaise(Number(a.observed_999_paise_per_gram)) : "—",
              a.reference_999_paise_per_gram ? formatInrPaise(Number(a.reference_999_paise_per_gram)) : "—",
              a.deviation_bps ? `${(Number(a.deviation_bps) / 100).toFixed(2)}%` : "—",
              new Date(Number(a.created_at_ms)).toLocaleString("en-IN"),
            ])}
          />
        </section>
      ) : null}
    </div>
  );
}
