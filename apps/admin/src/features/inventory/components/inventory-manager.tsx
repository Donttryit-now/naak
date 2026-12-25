"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar } from "../../../components/ui/info-bar";
import type {
  InventoryBalanceRow,
  InventoryOverviewData,
  InventoryStoreRow,
  StockMatrixFilter,
} from "../types";

function parseAddressJson(raw: string | undefined): {
  line1: string;
  city: string;
  state: string;
} {
  if (!raw) return { line1: "", city: "", state: "" };
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    return {
      line1: typeof obj.line1 === "string" ? obj.line1 : "",
      city: typeof obj.city === "string" ? obj.city : "",
      state: typeof obj.state === "string" ? obj.state : "",
    };
  } catch {
    return { line1: "", city: "", state: "" };
  }
}

function formatSyncTime(ms: number | null): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

interface StoreFormState {
  code: string;
  name: string;
  gstin: string;
  stateCode: string;
  pincode: string;
  line1: string;
  city: string;
  state: string;
  isOnlineWarehouse: boolean;
  isPosEnabled: boolean;
  isActive: boolean;
}

const EMPTY_STORE_FORM: StoreFormState = {
  code: "",
  name: "",
  gstin: "",
  stateCode: "37",
  pincode: "530027",
  line1: "",
  city: "Visakhapatnam",
  state: "Andhra Pradesh",
  isOnlineWarehouse: false,
  isPosEnabled: true,
  isActive: true,
};

export function InventoryManager() {
  const [tab, setTab] = useState<"stock" | "stores">("stock");
  const [data, setData] = useState<InventoryOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastSyncedMs, setLastSyncedMs] = useState<number | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);

  // Quick Set Stock form
  const [variantId, setVariantId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [availableQty, setAvailableQty] = useState("0");
  const [quarantineQty, setQuarantineQty] = useState("0");
  const [savingQuick, setSavingQuick] = useState(false);

  // Transfer Stock form
  const [showTransfer, setShowTransfer] = useState(false);
  const [trVariantId, setTrVariantId] = useState("");
  const [trFromStoreId, setTrFromStoreId] = useState("");
  const [trToStoreId, setTrToStoreId] = useState("");
  const [trQty, setTrQty] = useState("1");
  const [transferring, setTransferring] = useState(false);

  // Inline row edits: key = `${variant_id}::${store_id}`
  const [inlineDrafts, setInlineDrafts] = useState<Record<string, string>>({});
  const [busyRowKey, setBusyRowKey] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [storeFilter, setStoreFilter] = useState("ALL");
  const [matrixFilter, setMatrixFilter] = useState<StockMatrixFilter>("ALL");

  // Stores tab state
  const [showCreateStore, setShowCreateStore] = useState(false);
  const [createStoreForm, setCreateStoreForm] = useState<StoreFormState>(EMPTY_STORE_FORM);
  const [creatingStore, setCreatingStore] = useState(false);
  const [editingStoreId, setEditingStoreId] = useState<string | null>(null);
  const [editStoreForm, setEditStoreForm] = useState<StoreFormState>(EMPTY_STORE_FORM);
  const [savingStore, setSavingStore] = useState(false);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load(silent = false) {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/admin/api/admin/inventory/overview", {
        cache: "no-store",
      });
      const body = (await res.json()) as InventoryOverviewData & {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to load inventory.");
        return;
      }
      setData(body);
      setLastSyncedMs(Date.now());

      const skuVariants = (body.variants ?? []).filter(
        (v) => v.inventory_mode !== "TAGGED_PIECE"
      );
      if (!variantId && skuVariants[0]) setVariantId(skuVariants[0].id);
      if (!storeId && body.stores[0]) setStoreId(body.stores[0].id);
      if (!trVariantId && skuVariants[0]) setTrVariantId(skuVariants[0].id);
      if (!trFromStoreId && body.stores[0]) setTrFromStoreId(body.stores[0].id);
      if (!trToStoreId && body.stores[1]) setTrToStoreId(body.stores[1].id);
    } catch {
      if (!silent) setErr("Network error while loading inventory.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void load(true);
    }, 15_000);
    return () => window.clearInterval(id);
  }, [autoRefresh]);

  // Auto-prefill quick set form with current live balance whenever SKU or Store changes
  useEffect(() => {
    if (!data || !variantId || !storeId) return;
    const existing = data.balances.find(
      (b) => b.variant_id === variantId && b.store_id === storeId
    );
    setAvailableQty(String(existing?.available_qty ?? 0));
    setQuarantineQty(String(existing?.quarantine_qty ?? 0));
  }, [variantId, storeId, data]);

  async function saveBalance(args: {
    variantId: string;
    storeId: string;
    availableQty: number;
    quarantineQty?: number;
    successMsg: string;
    rowKey?: string;
  }) {
    setMsg("");
    setErr("");
    if (args.rowKey) setBusyRowKey(args.rowKey);
    try {
      const payload: Record<string, unknown> = {
        variantId: args.variantId,
        storeId: args.storeId,
        availableQty: Math.max(0, Math.floor(args.availableQty)),
      };
      if (args.quarantineQty !== undefined) {
        payload.quarantineQty = Math.max(0, Math.floor(args.quarantineQty));
      }
      const res = await fetch("/admin/api/admin/inventory/balances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to update stock.");
        return;
      }
      if (args.rowKey) {
        setInlineDrafts((prev) => {
          const next = { ...prev };
          delete next[args.rowKey!];
          return next;
        });
      }
      setMsg(args.successMsg);
      await load(true);
    } catch {
      setErr("Network error while updating stock.");
    } finally {
      if (args.rowKey) setBusyRowKey(null);
    }
  }

  async function handleQuickUpdate(e: React.FormEvent) {
    e.preventDefault();
    setSavingQuick(true);
    try {
      await saveBalance({
        variantId,
        storeId,
        availableQty: Number.parseInt(availableQty, 10) || 0,
        quarantineQty: Number.parseInt(quarantineQty, 10) || 0,
        successMsg: "Stock balance updated & synced live to Storefront!",
      });
    } finally {
      setSavingQuick(false);
    }
  }

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    const qty = Number.parseInt(trQty, 10);
    if (!Number.isFinite(qty) || qty < 1) {
      setErr("Transfer quantity must be at least 1.");
      return;
    }
    if (trFromStoreId === trToStoreId) {
      setErr("Source and destination stores must be different.");
      return;
    }
    setTransferring(true);
    try {
      const res = await fetch("/admin/api/admin/inventory/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: trVariantId,
          fromStoreId: trFromStoreId,
          toStoreId: trToStoreId,
          quantity: qty,
        }),
      });
      const body = (await res.json()) as {
        fromAvailableQty?: number;
        toAvailableQty?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        setErr(body.error?.message ?? "Stock transfer failed.");
        return;
      }
      setMsg(
        `Transferred ${qty} unit(s) atomically! Source now: ${body.fromAvailableQty ?? "—"}, Destination now: ${body.toAvailableQty ?? "—"}. Storefront updated.`
      );
      setTrQty("1");
      setShowTransfer(false);
      await load(true);
    } catch {
      setErr("Network error while transferring stock.");
    } finally {
      setTransferring(false);
    }
  }

  async function handleCreateStore(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    setCreatingStore(true);
    try {
      const res = await fetch("/admin/api/admin/stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: createStoreForm.code.trim().toUpperCase(),
          name: createStoreForm.name.trim(),
          gstin: createStoreForm.gstin.trim().toUpperCase(),
          stateCode: createStoreForm.stateCode.trim(),
          pincode: createStoreForm.pincode.trim(),
          address: {
            line1: createStoreForm.line1.trim(),
            city: createStoreForm.city.trim(),
            state: createStoreForm.state.trim(),
          },
          isOnlineWarehouse: createStoreForm.isOnlineWarehouse,
          isPosEnabled: createStoreForm.isPosEnabled,
        }),
      });
      const body = (await res.json()) as { code?: string; error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to create store.");
        return;
      }
      setMsg(`Store "${body.code ?? createStoreForm.code}" created!`);
      setCreateStoreForm(EMPTY_STORE_FORM);
      setShowCreateStore(false);
      await load(true);
    } catch {
      setErr("Network error while creating store.");
    } finally {
      setCreatingStore(false);
    }
  }

  function openEditStore(s: InventoryStoreRow) {
    const addr = parseAddressJson(s.address_json);
    setMsg("");
    setErr("");
    setEditingStoreId(s.id);
    setEditStoreForm({
      code: s.code,
      name: s.name,
      gstin: s.gstin ?? "",
      stateCode: s.state_code ?? "",
      pincode: s.pincode ?? "",
      line1: addr.line1,
      city: addr.city,
      state: addr.state,
      isOnlineWarehouse: s.is_online_warehouse === 1,
      isPosEnabled: s.is_pos_enabled === 1,
      isActive: s.is_active === 1,
    });
  }

  async function handleSaveStore(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStoreId) return;
    setMsg("");
    setErr("");
    setSavingStore(true);
    try {
      const res = await fetch(
        `/admin/api/admin/stores/${encodeURIComponent(editingStoreId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: editStoreForm.name.trim(),
            gstin: editStoreForm.gstin.trim().toUpperCase(),
            stateCode: editStoreForm.stateCode.trim(),
            pincode: editStoreForm.pincode.trim(),
            address: {
              line1: editStoreForm.line1.trim(),
              city: editStoreForm.city.trim(),
              state: editStoreForm.state.trim(),
            },
            isOnlineWarehouse: editStoreForm.isOnlineWarehouse,
            isPosEnabled: editStoreForm.isPosEnabled,
            isActive: editStoreForm.isActive,
          }),
        }
      );
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to update store.");
        return;
      }
      setMsg(`Store "${editStoreForm.code}" updated & synced live!`);
      setEditingStoreId(null);
      await load(true);
    } catch {
      setErr("Network error while updating store.");
    } finally {
      setSavingStore(false);
    }
  }

  async function toggleStoreFlag(
    s: InventoryStoreRow,
    field: "isOnlineWarehouse" | "isPosEnabled" | "isActive",
    nextVal: boolean
  ) {
    setMsg("");
    setErr("");
    const res = await fetch(
      `/admin/api/admin/stores/${encodeURIComponent(s.id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: nextVal }),
      }
    );
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? "Failed to update store.");
      return;
    }
    setMsg(`Updated "${s.name}" & synced storefront availability.`);
    await load(true);
  }

  const balances = data?.balances ?? [];
  const stores = data?.stores ?? [];
  const skuVariants = (data?.variants ?? []).filter(
    (v) => v.inventory_mode !== "TAGGED_PIECE"
  );

  // Live KPIs
  const onlineSellableUnits = balances
    .filter((b) => b.is_online_warehouse === 1 && b.store_is_active !== 0)
    .reduce((sum, b) => sum + b.available_qty, 0);
  const totalReserved = balances.reduce((sum, b) => sum + b.reserved_qty, 0);
  const totalQuarantine = balances.reduce((sum, b) => sum + b.quarantine_qty, 0);
  const lowOrOutCount = balances.filter((b) => b.available_qty <= 5).length;

  // Filtered matrix rows
  const q = search.trim().toLowerCase();
  const filteredBalances = balances.filter((b: InventoryBalanceRow) => {
    if (storeFilter !== "ALL" && b.store_id !== storeFilter) return false;
    if (matrixFilter === "ONLINE" && b.is_online_warehouse !== 1) return false;
    if (matrixFilter === "LOW" && !(b.available_qty > 0 && b.available_qty <= 5)) return false;
    if (matrixFilter === "OUT" && b.available_qty !== 0) return false;
    if (matrixFilter === "RESERVED" && b.reserved_qty === 0) return false;
    if (matrixFilter === "QUARANTINE" && b.quarantine_qty === 0) return false;
    if (matrixFilter === "TAGGED" && b.inventory_mode !== "TAGGED_PIECE") return false;
    if (!q) return true;
    return (
      b.product_title.toLowerCase().includes(q) ||
      b.sku_code.toLowerCase().includes(q) ||
      b.store_name.toLowerCase().includes(q) ||
      b.store_code.toLowerCase().includes(q)
    );
  });

  function renderStoreForm(
    form: StoreFormState,
    setForm: React.Dispatch<React.SetStateAction<StoreFormState>>,
    isCreate: boolean
  ) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Store Code</span>
            <input
              required
              disabled={!isCreate}
              placeholder="e.g. VZG-MAIN-01"
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Store / Hub Name</span>
            <input
              required
              placeholder="e.g. Gopalapatnam Main Showroom"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>GSTIN</span>
            <input
              required
              placeholder="37ABCDE1234F1Z5"
              value={form.gstin}
              onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>State Code (2 digits)</span>
            <input
              required
              maxLength={2}
              placeholder="37"
              value={form.stateCode}
              onChange={(e) => setForm((f) => ({ ...f, stateCode: e.target.value }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>PIN Code</span>
            <input
              required
              maxLength={6}
              placeholder="530027"
              value={form.pincode}
              onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value }))}
              className="admin-input"
            />
          </label>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, gridColumn: "span 2" }}>
            <span style={{ fontWeight: 500 }}>Address Line 1</span>
            <input
              required
              placeholder="# 10-168, Beside Kumar Shirts, Main Road"
              value={form.line1}
              onChange={(e) => setForm((f) => ({ ...f, line1: e.target.value }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>City</span>
            <input
              required
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>State</span>
            <input
              required
              value={form.state}
              onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
              className="admin-input"
            />
          </label>
        </div>

        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", paddingTop: 4 }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.isOnlineWarehouse}
              onChange={(e) => setForm((f) => ({ ...f, isOnlineWarehouse: e.target.checked }))}
            />
            <span>Online Fulfilment Hub (feeds Storefront stock)</span>
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={form.isPosEnabled}
              onChange={(e) => setForm((f) => ({ ...f, isPosEnabled: e.target.checked }))}
            />
            <span>POS Showroom Enabled</span>
          </label>
          {!isCreate ? (
            <label style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              />
              <span>Active</span>
            </label>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header + Live Sync Controls */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Inventory &amp; Stores</h1>
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            100% live omnichannel stock synced across Storefront, Checkout reservations, POS showrooms, and BIS-hallmarked pieces.
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
            Last synced: <strong>{formatSyncTime(lastSyncedMs)}</strong>
          </span>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            <span>Auto-refresh (15s)</span>
          </label>
          <button
            type="button"
            className="admin-btn-outline"
            style={{ height: 34, padding: "0 12px", fontSize: 12 }}
            onClick={() => void load()}
          >
            Refresh Now
          </button>
        </div>
      </div>

      <InfoBar
        title="Real-Time Omnichannel Stock Parity"
        description="SKU-quantity items sync directly from inventory_balances and instantly refresh Storefront in-stock badges and edge cache. Tagged-piece items show live authoritative counts directly from registered BIS-hallmarked pieces."
        affects={["Storefront In-Stock Badges", "Durable Object Reservations", "POS Showroom Stock"]}
      />

      {/* Live KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <div className="admin-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-subtle)" }}>
            Online Sellable Units
          </div>
          <div style={{ fontSize: 24, fontWeight: 600, marginTop: 4 }}>{onlineSellableUnits}</div>
        </div>
        <div className="admin-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-subtle)" }}>
            Reserved in Checkout
          </div>
          <div style={{ fontSize: 24, fontWeight: 600, marginTop: 4 }}>{totalReserved}</div>
        </div>
        <div className="admin-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-subtle)" }}>
            In QC Quarantine
          </div>
          <div style={{ fontSize: 24, fontWeight: 600, marginTop: 4 }}>{totalQuarantine}</div>
        </div>
        <div className="admin-card" style={{ padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-subtle)" }}>
            Low / Out of Stock (≤5)
          </div>
          <div style={{ fontSize: 24, fontWeight: 600, marginTop: 4, color: lowOrOutCount > 0 ? "var(--admin-danger-ink)" : undefined }}>
            {lowOrOutCount}
          </div>
        </div>
      </div>

      {/* 2-Tab Bar */}
      <div
        role="tablist"
        style={{
          display: "inline-flex",
          gap: 6,
          padding: 5,
          borderRadius: 10,
          background: "#f4f4f5",
          border: "1px solid var(--admin-border)",
          width: "fit-content",
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "stock"}
          onClick={() => setTab("stock")}
          style={{
            padding: "8px 16px",
            borderRadius: 7,
            border: 0,
            cursor: "pointer",
            fontSize: 13,
            fontWeight: 600,
            background: tab === "stock" ? "#0b0c10" : "transparent",
            color: tab === "stock" ? "#fff" : "#3f3f46",
          }}
        >
          Stock Matrix ({balances.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "stores"}
          onClick={() => setTab("stores")}
          style={{
            padding: "8px 16px",
            borderRadius: 7,
            border: 0,
            cursor: "pointer",
            fontSize: 13,
            fontWeight: 600,
            background: tab === "stores" ? "#0b0c10" : "transparent",
            color: tab === "stores" ? "#fff" : "#3f3f46",
          }}
        >
          Stores &amp; Hubs ({stores.length})
        </button>
      </div>

      {msg ? (
        <p style={{ margin: 0, padding: "10px 12px", borderRadius: 6, background: "#ecfdf5", border: "1px solid #a7f3d0", color: "var(--admin-success-ink)", fontSize: 13 }}>
          {msg}
        </p>
      ) : null}
      {err ? (
        <p role="alert" style={{ margin: 0, padding: "10px 12px", borderRadius: 6, background: "var(--admin-danger-bg)", border: "1px solid var(--admin-danger-border)", color: "var(--admin-danger-ink)", fontSize: 13 }}>
          {err}
        </p>
      ) : null}

      {tab === "stock" ? (
        <>
          {/* Quick Set Balance Form (SKU_QUANTITY only, auto-prefills live qty) */}
          <form onSubmit={(e) => void handleQuickUpdate(e)} className="admin-card" style={{ padding: 18, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, flex: "1 1 280px" }}>
              <span style={{ fontWeight: 500 }}>Product / SKU (Quantity-tracked)</span>
              <select value={variantId} onChange={(e) => setVariantId(e.target.value)} className="admin-input">
                {skuVariants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.product_title} — {v.sku_code} ({v.size_label})
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, flex: "1 1 220px" }}>
              <span style={{ fontWeight: 500 }}>Store / Vault</span>
              <select value={storeId} onChange={(e) => setStoreId(e.target.value)} className="admin-input">
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, width: 120 }}>
              <span style={{ fontWeight: 500 }}>Available Qty</span>
              <input
                type="number"
                min={0}
                required
                value={availableQty}
                onChange={(e) => setAvailableQty(e.target.value)}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, width: 120 }}>
              <span style={{ fontWeight: 500 }}>Quarantine Qty</span>
              <input
                type="number"
                min={0}
                value={quarantineQty}
                onChange={(e) => setQuarantineQty(e.target.value)}
                className="admin-input"
              />
            </label>
            <button type="submit" disabled={savingQuick} className="admin-btn-primary">
              {savingQuick ? "Saving..." : "Set Stock Balance"}
            </button>
            <button
              type="button"
              className="admin-btn-outline"
              onClick={() => setShowTransfer((v) => !v)}
            >
              {showTransfer ? "Hide Transfer" : "Transfer Between Stores"}
            </button>
          </form>

          {/* Collapsible Inter-Store Transfer Form */}
          {showTransfer ? (
            <form onSubmit={(e) => void handleTransfer(e)} className="admin-card" style={{ padding: 18, border: "1.5px solid #0b0c10", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
              <div style={{ width: "100%", fontSize: 14, fontWeight: 600 }}>
                Atomic Inter-Store Stock Transfer
              </div>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, flex: "1 1 240px" }}>
                <span style={{ fontWeight: 500 }}>SKU</span>
                <select value={trVariantId} onChange={(e) => setTrVariantId(e.target.value)} className="admin-input">
                  {skuVariants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.product_title} — {v.sku_code}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, flex: "1 1 180px" }}>
                <span style={{ fontWeight: 500 }}>From Store</span>
                <select value={trFromStoreId} onChange={(e) => setTrFromStoreId(e.target.value)} className="admin-input">
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, flex: "1 1 180px" }}>
                <span style={{ fontWeight: 500 }}>To Store</span>
                <select value={trToStoreId} onChange={(e) => setTrToStoreId(e.target.value)} className="admin-input">
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, width: 100 }}>
                <span style={{ fontWeight: 500 }}>Qty</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={trQty}
                  onChange={(e) => setTrQty(e.target.value)}
                  className="admin-input"
                />
              </label>
              <button type="submit" disabled={transferring} className="admin-btn-primary">
                {transferring ? "Transferring..." : "Transfer Stock"}
              </button>
            </form>
          ) : null}

          {/* Search & Filters */}
          <div style={{ display: "flex", gap: 10, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", flex: "1 1 360px" }}>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product, SKU, or store..."
                className="admin-input"
                style={{ flex: "1 1 220px", maxWidth: 320 }}
              />
              <select
                value={storeFilter}
                onChange={(e) => setStoreFilter(e.target.value)}
                className="admin-input"
                style={{ width: 220 }}
              >
                <option value="ALL">All Stores &amp; Vaults</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {(
                [
                  ["ALL", "All"],
                  ["ONLINE", "Online Hub"],
                  ["LOW", "Low (≤5)"],
                  ["OUT", "Out of Stock"],
                  ["RESERVED", "Reserved"],
                  ["QUARANTINE", "Quarantine"],
                  ["TAGGED", "Tagged Pieces"],
                ] as Array<[StockMatrixFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={matrixFilter === key ? "admin-btn-primary" : "admin-btn-outline"}
                  style={{ height: 32, padding: "0 11px", fontSize: 12 }}
                  onClick={() => setMatrixFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <DataTable
            headers={["Product", "SKU / Size", "Store / Channel", "Available (Live)", "Reserved", "Quarantine"]}
            emptyText={loading ? "Loading live stock..." : "No inventory rows match your filter."}
            rows={filteredBalances.map((b) => {
              const rowKey = `${b.variant_id}::${b.store_id}`;
              const isTagged = b.inventory_mode === "TAGGED_PIECE";
              const isBusy = busyRowKey === rowKey;
              const draftVal = inlineDrafts[rowKey] ?? String(b.available_qty);
              const draftChanged = draftVal !== String(b.available_qty);

              return [
                <div key="p" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <strong>{b.product_title}</strong>
                  <span style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>
                    {b.purity} · {isTagged ? "Tagged Piece" : "SKU Quantity"}
                  </span>
                </div>,
                <span key="sku" style={{ fontSize: 12.5 }}>
                  {b.sku_code}
                  {b.size_label ? ` (${b.size_label})` : ""}
                </span>,
                <div key="s" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 500 }}>{b.store_name}</span>
                  <span
                    className="admin-badge"
                    style={
                      b.is_online_warehouse === 1 && b.store_is_active !== 0
                        ? { background: "#eff6ff", color: "#1d4ed8", width: "fit-content" }
                        : { width: "fit-content" }
                    }
                  >
                    {b.is_online_warehouse === 1 && b.store_is_active !== 0
                      ? "Live Online"
                      : b.store_is_active === 0
                        ? "Store Inactive"
                        : "Showroom Only"}
                  </span>
                </div>,
                isTagged ? (
                  <div key="a" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className={b.available_qty > 0 ? "admin-badge admin-badge-ok" : "admin-badge admin-badge-danger"}>
                      {b.available_qty} pcs
                    </span>
                    <Link
                      href="/hallmark-records"
                      style={{ fontSize: 11.5, textDecoration: "underline", color: "var(--admin-ink)" }}
                    >
                      Manage Pieces →
                    </Link>
                  </div>
                ) : (
                  <div key="a" style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <button
                      type="button"
                      disabled={isBusy || b.available_qty <= 0}
                      className="admin-btn-secondary"
                      style={{ height: 28, width: 28, padding: 0, fontSize: 14 }}
                      onClick={() =>
                        void saveBalance({
                          variantId: b.variant_id,
                          storeId: b.store_id,
                          availableQty: Math.max(0, b.available_qty - 1),
                          successMsg: `Updated ${b.sku_code} at ${b.store_name} to ${Math.max(0, b.available_qty - 1)}.`,
                          rowKey,
                        })
                      }
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={0}
                      value={draftVal}
                      disabled={isBusy}
                      onChange={(e) =>
                        setInlineDrafts((prev) => ({
                          ...prev,
                          [rowKey]: e.target.value,
                        }))
                      }
                      className="admin-input"
                      style={{ width: 64, height: 28, textAlign: "center", padding: "0 4px", fontSize: 12.5 }}
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      className="admin-btn-secondary"
                      style={{ height: 28, width: 28, padding: 0, fontSize: 14 }}
                      onClick={() =>
                        void saveBalance({
                          variantId: b.variant_id,
                          storeId: b.store_id,
                          availableQty: b.available_qty + 1,
                          successMsg: `Updated ${b.sku_code} at ${b.store_name} to ${b.available_qty + 1}.`,
                          rowKey,
                        })
                      }
                    >
                      +
                    </button>
                    {draftChanged ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        className="admin-btn-primary"
                        style={{ height: 28, padding: "0 9px", fontSize: 11.5 }}
                        onClick={() =>
                          void saveBalance({
                            variantId: b.variant_id,
                            storeId: b.store_id,
                            availableQty: Math.max(0, Number.parseInt(draftVal, 10) || 0),
                            successMsg: `Saved ${b.sku_code} at ${b.store_name} — synced live!`,
                            rowKey,
                          })
                        }
                      >
                        Save
                      </button>
                    ) : null}
                  </div>
                ),
                <span key="r" style={{ fontWeight: b.reserved_qty > 0 ? 600 : 400 }}>
                  {b.reserved_qty}
                </span>,
                <div key="q" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span className={b.quarantine_qty > 0 ? "admin-badge admin-badge-warn" : ""}>
                    {b.quarantine_qty}
                  </span>
                  {!isTagged && b.quarantine_qty > 0 ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      className="admin-btn-outline"
                      style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                      onClick={() =>
                        void saveBalance({
                          variantId: b.variant_id,
                          storeId: b.store_id,
                          availableQty: b.available_qty + b.quarantine_qty,
                          quarantineQty: 0,
                          successMsg: `Released ${b.quarantine_qty} QC unit(s) back to Available for ${b.sku_code}!`,
                          rowKey,
                        })
                      }
                    >
                      Release All
                    </button>
                  ) : null}
                </div>,
              ];
            })}
          />
        </>
      ) : (
        /* Stores & Hubs Tab */
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Configured Stores &amp; Fulfilment Hubs</h2>
            <button
              type="button"
              className="admin-btn-primary"
              onClick={() => setShowCreateStore((v) => !v)}
            >
              {showCreateStore ? "Cancel" : "+ Add Store / Vault"}
            </button>
          </div>

          {showCreateStore ? (
            <form onSubmit={(e) => void handleCreateStore(e)} className="admin-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Create New Store / Vault</h3>
              {renderStoreForm(createStoreForm, setCreateStoreForm, true)}
              <div>
                <button type="submit" disabled={creatingStore} className="admin-btn-primary">
                  {creatingStore ? "Creating..." : "Create Store"}
                </button>
              </div>
            </form>
          ) : null}

          {editingStoreId ? (
            <form onSubmit={(e) => void handleSaveStore(e)} className="admin-card" style={{ padding: 20, border: "1.5px solid #0b0c10", display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Edit Store: {editStoreForm.code}</h3>
                <button type="button" className="admin-btn-secondary" style={{ height: 30, fontSize: 12 }} onClick={() => setEditingStoreId(null)}>
                  Cancel
                </button>
              </div>
              {renderStoreForm(editStoreForm, setEditStoreForm, false)}
              <div style={{ display: "flex", gap: 8 }}>
                <button type="submit" disabled={savingStore} className="admin-btn-primary">
                  {savingStore ? "Saving..." : "Save Store Live"}
                </button>
                <button type="button" className="admin-btn-secondary" onClick={() => setEditingStoreId(null)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          <DataTable
            headers={["Code", "Name & Address", "GSTIN / PIN", "Online Hub", "POS Showroom", "Status", "Actions"]}
            emptyText="No stores configured."
            rows={stores.map((s) => {
              const addr = parseAddressJson(s.address_json);
              return [
                <strong key="c">{s.code}</strong>,
                <div key="n" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <span style={{ fontWeight: 600 }}>{s.name}</span>
                  <span style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
                    {addr.city ? `${addr.city}, ${addr.state}` : addr.line1 || "—"}
                  </span>
                </div>,
                <div key="g" style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 12 }}>
                  <span>{s.gstin ?? "—"}</span>
                  <span style={{ color: "var(--admin-ink-subtle)" }}>PIN: {s.pincode ?? "—"}</span>
                </div>,
                <button
                  key="oh"
                  type="button"
                  className={s.is_online_warehouse === 1 ? "admin-badge admin-badge-ok" : "admin-badge"}
                  style={{ cursor: "pointer", border: 0 }}
                  onClick={() => void toggleStoreFlag(s, "isOnlineWarehouse", s.is_online_warehouse !== 1)}
                >
                  {s.is_online_warehouse === 1 ? "YES (Online)" : "NO"}
                </button>,
                <button
                  key="pos"
                  type="button"
                  className={s.is_pos_enabled === 1 ? "admin-badge admin-badge-ok" : "admin-badge"}
                  style={{ cursor: "pointer", border: 0 }}
                  onClick={() => void toggleStoreFlag(s, "isPosEnabled", s.is_pos_enabled !== 1)}
                >
                  {s.is_pos_enabled === 1 ? "YES (POS)" : "NO"}
                </button>,
                <button
                  key="st"
                  type="button"
                  className={s.is_active === 1 ? "admin-badge admin-badge-ok" : "admin-badge admin-badge-danger"}
                  style={{ cursor: "pointer", border: 0 }}
                  onClick={() => void toggleStoreFlag(s, "isActive", s.is_active !== 1)}
                >
                  {s.is_active === 1 ? "Active" : "Inactive"}
                </button>,
                <button
                  key="edit"
                  type="button"
                  className="admin-btn-outline"
                  style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
                  onClick={() => openEditStore(s)}
                >
                  Edit
                </button>,
              ];
            })}
          />
        </div>
      )}
    </div>
  );
}
