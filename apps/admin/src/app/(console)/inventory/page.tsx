"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar } from "../../../components/ui/info-bar";

interface OverviewData {
  balances: Array<{
    id: string;
    variant_id: string;
    store_id: string;
    available_qty: number;
    reserved_qty: number;
    quarantine_qty: number;
    sku_code: string;
    variant_title: string;
    size_label: string;
    product_title: string;
    purity: string;
    store_code: string;
    store_name: string;
  }>;
  stores: Array<{
    id: string;
    code: string;
    name: string;
    is_online_warehouse: number;
    is_pos_enabled: number;
    is_active: number;
  }>;
  variants: Array<{
    id: string;
    sku_code: string;
    title: string;
    size_label: string;
    product_title: string;
    purity: string;
  }>;
}

export default function AdminInventoryPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [variantId, setVariantId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [availableQty, setAvailableQty] = useState("20");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load() {
    const res = await fetch("/admin/api/admin/inventory/overview", { cache: "no-store" });
    const body = (await res.json()) as OverviewData & { error?: { message?: string } };
    if (!res.ok) { setErr(body.error?.message ?? "Failed to load inventory."); return; }
    setData(body);
    if (body.variants[0] && !variantId) setVariantId(body.variants[0].id);
    if (body.stores[0] && !storeId) setStoreId(body.stores[0].id);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleUpdateStock(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr("");
    const res = await fetch("/admin/api/admin/inventory/balances", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        variantId,
        storeId,
        availableQty: Number.parseInt(availableQty, 10),
      }),
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(body.error?.message ?? "Failed to update stock."); return; }
    setMsg("Stock balance updated in D1.");
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Inventory &amp; Stores</h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Per-SKU stock across your online fulfilment vault and physical showrooms.
        </p>
      </div>

      <InfoBar
        title="Omnichannel Stock Safety"
        description="Available qty is sellable online (from the Online Warehouse) or in showrooms. Reserved qty is locked during active checkouts via Durable Objects so two buyers can never oversell the same silver piece. Quarantine qty holds returned items awaiting purity QC."
        affects={["In-Stock Badges", "Checkout Reservation", "POS Availability"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      <form onSubmit={(e) => void handleUpdateStock(e)} className="admin-card" style={{ padding: 20, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, flex: "1 1 280px" }}>
          <span>Product / SKU</span>
          <select value={variantId} onChange={(e) => setVariantId(e.target.value)} className="admin-input">
            {(data?.variants ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.product_title} — {v.sku_code} ({v.size_label})
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, flex: "1 1 220px" }}>
          <span>Store / Vault</span>
          <select value={storeId} onChange={(e) => setStoreId(e.target.value)} className="admin-input">
            {(data?.stores ?? []).map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
            ))}
          </select>
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, width: 140 }}>
          <span>Available Qty</span>
          <input type="number" min={0} required value={availableQty} onChange={(e) => setAvailableQty(e.target.value)} className="admin-input" />
        </label>
        <button type="submit" className="admin-btn-primary">Set Stock Balance</button>
      </form>

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Live Variant Stock Matrix</h2>
        <DataTable
          headers={["Product", "SKU / Size", "Store", "Available", "Reserved", "Quarantine"]}
          rows={(data?.balances ?? []).map((b) => [
            <strong key="p">{b.product_title}</strong>,
            `${b.sku_code} (${b.size_label})`,
            b.store_name,
            <span key="a" className={b.available_qty > 0 ? "admin-badge admin-badge-ok" : "admin-badge admin-badge-danger"}>{b.available_qty}</span>,
            String(b.reserved_qty),
            String(b.quarantine_qty),
          ])}
        />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Configured Stores &amp; Hubs</h2>
        <DataTable
          headers={["Code", "Name", "Online Hub", "POS Showroom", "Status"]}
          rows={(data?.stores ?? []).map((s) => [
            <strong key="c">{s.code}</strong>,
            s.name,
            s.is_online_warehouse === 1 ? "YES" : "NO",
            s.is_pos_enabled === 1 ? "YES" : "NO",
            s.is_active === 1 ? "Active" : "Inactive",
          ])}
        />
      </section>
    </div>
  );
}
