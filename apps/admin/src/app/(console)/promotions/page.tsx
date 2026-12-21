"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";
import { formatInrPaise } from "../../../lib/config/api";

interface PromoRow {
  id: string;
  code: string;
  title: string;
  discount_kind: "FLAT_PAISE" | "PERCENT_BPS" | "MAKING_CHARGE_PERCENT_BPS";
  discount_value: number;
  min_order_paise: number;
  max_discount_paise: number | null;
  usage_limit_total: number | null;
  usage_count: number;
  is_active: number;
}

export default function AdminPromotionsPage() {
  const [items, setItems] = useState<PromoRow[]>([]);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<PromoRow["discount_kind"]>("MAKING_CHARGE_PERCENT_BPS");
  const [valueInput, setValueInput] = useState("20");
  const [minOrderRupees, setMinOrderRupees] = useState("1000");
  const [maxDiscRupees, setMaxDiscRupees] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    const res = await fetch("/admin/api/admin/promotions", { cache: "no-store" });
    const data = (await res.json()) as { items?: PromoRow[]; error?: { message?: string } };
    if (res.ok) setItems(data.items ?? []);
    else setErr(data.error?.message ?? "Failed to load promotions.");
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr("");
    const res = await fetch("/admin/api/admin/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: code.trim().toUpperCase(),
        title: title.trim(),
        discountKind: kind,
        discountValue: Math.round(Number(valueInput) * 100),
        minOrderPaise: Math.round(Number(minOrderRupees || "0") * 100),
        maxDiscountPaise: maxDiscRupees ? Math.round(Number(maxDiscRupees) * 100) : null,
        usageLimitTotal: usageLimit ? Number.parseInt(usageLimit, 10) : null,
        endsAtMs: null,
        isActive: true,
      }),
    });
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(b.error?.message ?? "Failed to create coupon."); return; }
    setMsg(`Coupon ${code.trim().toUpperCase()} created and live.`);
    setCode(""); setTitle("");
    await load();
  }

  async function toggleActive(p: PromoRow) {
    setMsg(""); setErr("");
    const res = await fetch(`/admin/api/admin/promotions/${encodeURIComponent(p.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: p.is_active !== 1 }),
    });
    if (!res.ok) { setErr("Failed to update coupon."); return; }
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Promotions &amp; Coupons</h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Configure flat discounts, percentage-off offers, and jewellery-specific making-charge waivers.
        </p>
      </div>

      <InfoBar
        title="Jewellery-Smart Discounts"
        description="In silver retail, discounting 'Making Charge %' protects your metal margin during Akshaya Tritiya, Diwali, and wedding seasons so you never sell pure silver below cost."
        affects={["Checkout Quote", "Order Discounts", "GST Taxable Value"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      <form onSubmit={(e) => void handleCreate(e)} className="admin-card" style={{ padding: 20, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        <input required placeholder="CODE (e.g. FESTIVE925)" value={code} onChange={(e) => setCode(e.target.value)} className="admin-input" />
        <input required placeholder="Offer Title" value={title} onChange={(e) => setTitle(e.target.value)} className="admin-input" />
        <select value={kind} onChange={(e) => setKind(e.target.value as PromoRow["discount_kind"])} className="admin-input">
          <option value="MAKING_CHARGE_PERCENT_BPS">Making Charge % Off</option>
          <option value="PERCENT_BPS">Order % Off</option>
          <option value="FLAT_PAISE">Flat ₹ Off</option>
        </select>
        <input type="number" step="0.01" required placeholder={kind === "FLAT_PAISE" ? "Amount (₹)" : "Percent (%)"} value={valueInput} onChange={(e) => setValueInput(e.target.value)} className="admin-input" />
        <input type="number" placeholder="Min Order (₹)" value={minOrderRupees} onChange={(e) => setMinOrderRupees(e.target.value)} className="admin-input" />
        <input type="number" placeholder="Max Discount (₹)" value={maxDiscRupees} onChange={(e) => setMaxDiscRupees(e.target.value)} className="admin-input" />
        <input type="number" placeholder="Usage Limit (opt)" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} className="admin-input" />
        <button type="submit" className="admin-btn-primary">Create Coupon</button>
      </form>

      <div style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>
        Usage Note <InfoTip text="Customers apply codes at Checkout. Inactive coupons are rejected immediately." />
      </div>

      <DataTable
        headers={["Code", "Title", "Type", "Value", "Min Order", "Usage", "Status", "Toggle"]}
        emptyText="No coupons created yet."
        rows={items.map((p) => [
          <strong key="c">{p.code}</strong>,
          p.title,
          p.discount_kind,
          p.discount_kind === "FLAT_PAISE"
            ? formatInrPaise(p.discount_value)
            : `${(p.discount_value / 100).toFixed(2)}%`,
          formatInrPaise(p.min_order_paise),
          `${p.usage_count}${p.usage_limit_total ? ` / ${p.usage_limit_total}` : ""}`,
          <span key="s" className={p.is_active === 1 ? "admin-badge admin-badge-ok" : "admin-badge"}>{p.is_active === 1 ? "Active" : "Paused"}</span>,
          <button key="t" type="button" className="admin-btn-outline" style={{ height: 28 }} onClick={() => void toggleActive(p)}>
            {p.is_active === 1 ? "Pause" : "Activate"}
          </button>,
        ])}
      />
    </div>
  );
}
