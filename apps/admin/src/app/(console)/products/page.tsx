"use client";

import { useEffect, useState } from "react";
import type { CategorySummary, ProductCard } from "@silver/api-contracts";
import { DataTable } from "../../../components/data-grid/data-table";
import { formatInrPaise, formatWeightMg } from "../../../lib/config/api";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<ProductCard[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Quick create form state
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [purity, setPurity] = useState<"925" | "990" | "999">("925");
  const [netWeightMg, setNetWeightMg] = useState("10000");
  const [makingPaise, setMakingPaise] = useState("50000");
  const [skuCode, setSkuCode] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/products", { cache: "no-store" });
      const data = (await res.json()) as {
        products?: ProductCard[];
        categories?: CategorySummary[];
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(data.error?.message ?? "Unable to load products.");
        return;
      }
      setProducts(data.products ?? []);
      const cats = data.categories ?? [];
      setCategories(cats);
      if (cats[0] && !categoryId) {
        setCategoryId(cats[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setErrorMsg("");
    const weightInt = Number.parseInt(netWeightMg, 10);
    const makingInt = Number.parseInt(makingPaise, 10);

    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: slug.trim().toLowerCase(),
        title: title.trim(),
        subtitle: null,
        description: `${title.trim()} crafted in hallmarked ${purity} silver.`,
        categoryId,
        primaryCollectionId: null,
        hsnCode: purity === "925" ? "711311" : "711411",
        purity,
        inventoryMode: "SKU_QUANTITY",
        makingChargeMode: "FLAT_PAISE",
        makingChargeValue: makingInt,
        stoneChargePaise: 0,
        referenceWeight: {
          grossMg: weightInt,
          lessMg: 0,
          netMg: weightInt,
        },
        attributes: {},
        status: "ACTIVE",
        variants: [
          {
            skuCode: skuCode.trim().toUpperCase(),
            title: "Standard",
            sizeLabel: "Standard",
            weight: {
              grossMg: weightInt,
              lessMg: 0,
              netMg: weightInt,
            },
            makingChargeOverridePaise: null,
            stoneChargePaise: 0,
            sortOrder: 1,
          },
        ],
      }),
    });
    const data = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErrorMsg(data.error?.message ?? "Failed to create product.");
      return;
    }
    setMessage("Product created in D1.");
    setTitle("");
    setSlug("");
    setSkuCode("");
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Products</h1>

      <form
        onSubmit={(e) => void handleCreate(e)}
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
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={{ height: 38, padding: "0 10px", border: "1px solid #d1d5db", borderRadius: 6 }}
        />
        <input
          required
          placeholder="slug-kebab-case"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          style={{ height: 38, padding: "0 10px", border: "1px solid #d1d5db", borderRadius: 6 }}
        />
        <input
          required
          placeholder="SKU-925-NEW-01"
          value={skuCode}
          onChange={(e) => setSkuCode(e.target.value)}
          style={{ height: 38, padding: "0 10px", border: "1px solid #d1d5db", borderRadius: 6 }}
        />
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          style={{ height: 38, padding: "0 10px", border: "1px solid #d1d5db", borderRadius: 6 }}
        >
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
        <select
          value={purity}
          onChange={(e) => setPurity(e.target.value as "925" | "990" | "999")}
          style={{ height: 38, padding: "0 10px", border: "1px solid #d1d5db", borderRadius: 6 }}
        >
          <option value="925">925</option>
          <option value="990">990</option>
          <option value="999">999</option>
        </select>
        <input
          type="number"
          required
          placeholder="Net Weight (mg)"
          value={netWeightMg}
          onChange={(e) => setNetWeightMg(e.target.value)}
          style={{ height: 38, padding: "0 10px", border: "1px solid #d1d5db", borderRadius: 6 }}
        />
        <input
          type="number"
          required
          placeholder="Making (paise)"
          value={makingPaise}
          onChange={(e) => setMakingPaise(e.target.value)}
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
          Create Product
        </button>
      </form>

      {message ? <p style={{ margin: 0, color: "#047857", fontSize: 13 }}>{message}</p> : null}
      {errorMsg ? <p style={{ margin: 0, color: "#b91c1c", fontSize: 13 }}>{errorMsg}</p> : null}

      {loading ? (
        <p style={{ fontSize: 14, color: "#6b7280" }}>Loading products...</p>
      ) : (
        <DataTable
          headers={["Title", "Slug", "Purity", "Net Wt", "Price (incl. GST)", "Stock"]}
          rows={products.map((p) => [
            p.title,
            p.slug,
            p.purity,
            formatWeightMg(p.netWeightMg),
            formatInrPaise(p.indicativePrice.amountMinor),
            p.inStock ? "In Stock" : "Out of Stock",
          ])}
        />
      )}
    </div>
  );
}
