"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";

interface AuditEntry {
  id: string;
  actorType: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
}

export default function AdminAuditLogPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [verifyMsg, setVerifyMsg] = useState("");
  const [checkoutEnabled, setCheckoutEnabled] = useState(true);
  const [codEnabled, setCodEnabled] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [banner, setBanner] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    const [lRes, fRes] = await Promise.all([
      fetch("/admin/api/admin/audit/logs", { cache: "no-store" }),
      fetch("/admin/api/admin/system/flags", { cache: "no-store" }),
    ]);
    if (lRes.ok) {
      const l = (await lRes.json()) as { items?: AuditEntry[] };
      setLogs(l.items ?? []);
    }
    if (fRes.ok) {
      const f = (await fRes.json()) as { flags?: Record<string, unknown> };
      const fl = f.flags ?? {};
      setCheckoutEnabled(fl.CHECKOUT_ENABLED !== false);
      setCodEnabled(fl.COD_GLOBAL_ENABLED !== false);
      setMaintenanceMode(fl.MAINTENANCE_MODE === true);
      setBanner(typeof fl.MAINTENANCE_BANNER === "string" ? fl.MAINTENANCE_BANNER : "");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function verifyChain() {
    setVerifyMsg("");
    const res = await fetch("/admin/api/admin/audit/verify", { cache: "no-store" });
    const b = (await res.json()) as { valid?: boolean; checkedCount?: number };
    setVerifyMsg(
      b.valid
        ? `Chain VALID — zero tampering detected across immutable ledger.`
        : `ALERT — audit hash chain mismatch detected!`
    );
  }

  async function saveFlags(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr("");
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
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(b.error?.message ?? "Failed to update kill-switches."); return; }
    setMsg("System kill-switches updated and logged to audit chain.");
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Kill-Switches &amp; Audit Ledger</h1>
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Emergency store safety switches plus tamper-evident SHA-256 WORM activity logs.
          </p>
        </div>
        <button type="button" className="admin-btn-primary" onClick={() => void verifyChain()}>
          Verify Hash Chain
        </button>
      </div>

      <InfoBar
        title="Emergency Safety Controls & Compliance Ledger"
        description="Pause Checkout or COD instantly during extreme silver volatility or courier outages. Every single admin change across the entire platform is recorded permanently below with cryptographic SHA-256 chaining."
        affects={["Global Checkout", "Insured COD", "Compliance Audit"]}
      />

      {verifyMsg ? <p style={{ margin: 0, color: verifyMsg.includes("VALID") ? "var(--admin-success-ink)" : "var(--admin-danger-ink)", fontSize: 13, fontWeight: 600 }}>{verifyMsg}</p> : null}
      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      <form onSubmit={(e) => void saveFlags(e)} className="admin-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Storefront Kill-Switches</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 20, fontSize: 13 }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <input type="checkbox" checked={checkoutEnabled} onChange={(e) => setCheckoutEnabled(e.target.checked)} />
            Checkout Enabled <InfoTip text="Turn off to pause all new orders temporarily." />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <input type="checkbox" checked={codEnabled} onChange={(e) => setCodEnabled(e.target.checked)} />
            Global Insured COD Enabled <InfoTip text="Disable COD nationwide while keeping prepaid UPI/Cards active." />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <input type="checkbox" checked={maintenanceMode} onChange={(e) => setMaintenanceMode(e.target.checked)} />
            Maintenance Mode
          </label>
        </div>
        <input
          placeholder="Optional Maintenance Banner message"
          value={banner}
          onChange={(e) => setBanner(e.target.value)}
          className="admin-input"
        />
        <button type="submit" className="admin-btn-primary" style={{ width: "fit-content" }}>Save Kill-Switches</button>
      </form>

      <DataTable
        headers={["Action", "Entity", "Actor", "Entity ID", "Time"]}
        rows={logs.map((e) => [
          <strong key="a">{e.action}</strong>,
          e.entityType,
          `${e.actorType}: ${e.actorId}`,
          e.entityId,
          new Date(e.createdAt).toLocaleString("en-IN"),
        ])}
      />
    </div>
  );
}
