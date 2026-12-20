"use client";

import { useEffect, useState } from "react";
import type { StoreDto } from "@silver/api-contracts";
import { DataTable } from "../../../components/data-grid/data-table";

export default function AdminInventoryPage() {
  const [stores, setStores] = useState<StoreDto[]>([]);
  const [variantId, setVariantId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [availableQty, setAvailableQty] = useState("10");
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/admin/stores", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: StoreDto[] };
      const list = data.items ?? [];
      setStores(list);
      if (list[0]) setStoreId(list[0].id);
    })();
  }, []);

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setErrorMsg("");
    const res = await fetch("/api/admin/inventory/balances", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        variantId: variantId.trim(),
        storeId,
        availableQty: Number.parseInt(availableQty, 10),
      }),
    });
    const data = (await res.json()) as {
      availableQty?: number;
      error?: { message?: string };
    };
    if (!res.ok) {
      setErrorMsg(data.error?.message ?? "Failed to update balance.");
      return;
    }
    setMessage(`Updated stock balance to ${data.availableQty ?? availableQty}.`);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Inventory &amp; Stores</h1>

      <form
        onSubmit={(e) => void handleUpdate(e)}
        style={{
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          padding: 20,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
        }}
      >
        <input
          required
          placeholder="Variant ID (e.g. var_oc_ring_6)"
          value={variantId}
          onChange={(e) => setVariantId(e.target.value)}
          style={{ height: 38, padding: "0 10px", border: "1px solid #d1d5db", borderRadius: 6 }}
        />
        <select
          value={storeId}
          onChange={(e) => setStoreId(e.target.value)}
          style={{ height: 38, padding: "0 10px", border: "1px solid #d1d5db", borderRadius: 6 }}
        >
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.code})
            </option>
          ))}
        </select>
        <input
          type="number"
          min={0}
          required
          value={availableQty}
          onChange={(e) => setAvailableQty(e.target.value)}
          style={{ height: 38, padding: "0 10px", border: "1px solid #d1d5db", borderRadius: 6 }}
        />
        <button
          type="submit"
          style={{
            height: 38,
            borderRadius: 6,
            border: 0,
            background: "#111827",
            color: "#ffffff",
            cursor: "pointer",
          }}
        >
          Set Available Qty
        </button>
      </form>

      {message ? <p style={{ margin: 0, color: "#047857", fontSize: 13 }}>{message}</p> : null}
      {errorMsg ? <p style={{ margin: 0, color: "#b91c1c", fontSize: 13 }}>{errorMsg}</p> : null}

      <DataTable
        headers={["Code", "Store / Hub", "GSTIN", "PIN", "Online Warehouse", "POS Enabled"]}
        rows={stores.map((s) => [
          s.code,
          s.name,
          s.gstin,
          s.pincode,
          s.isOnlineWarehouse ? "Yes" : "No",
          s.isPosEnabled ? "Yes" : "No",
        ])}
      />
    </div>
  );
}
