"use client";

import { useEffect, useState } from "react";
import type { CategorySummary, ProductCard } from "@silver/api-contracts";
import { DataTable } from "../../../components/data-grid/data-table";
import { formatInrPaise, formatWeightMg } from "../../../lib/config/api";

const TINY_WEBP_BLUR =
  "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=";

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

  // Direct R2 Image Upload state
  const [uploadProductId, setUploadProductId] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);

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
      const list = data.products ?? [];
      setProducts(list);
      if (list[0] && !uploadProductId) {
        setUploadProductId(list[0].id);
      }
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

  async function handleUploadImage(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadProductId || !uploadFile) {
      setErrorMsg("Select a product and an image file first.");
      return;
    }
    setUploading(true);
    setMessage("");
    setErrorMsg("");
    setUploadedPreviewUrl(null);
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      const upRes = await fetch("/api/admin/media/upload?purpose=PRODUCT_MEDIA", {
        method: "POST",
        body: formData,
      });
      const upData = (await upRes.json()) as {
        r2Key?: string;
        mimeType?: "image/jpeg" | "image/webp" | "image/avif";
        publicPath?: string;
        error?: { message?: string };
      };
      if (!upRes.ok || !upData.r2Key || !upData.mimeType) {
        setErrorMsg(upData.error?.message ?? "R2 image upload failed.");
        return;
      }

      const selectedProduct = products.find((p) => p.id === uploadProductId);
      const attachRes = await fetch(
        `/api/admin/products/${encodeURIComponent(uploadProductId)}/media`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            variantId: null,
            r2Key400w: upData.r2Key,
            r2Key800w: upData.r2Key,
            r2Key1800w: upData.r2Key,
            mimeType: upData.mimeType,
            altText: selectedProduct?.title ?? "Silver jewellery product image",
            blurDataUrl: TINY_WEBP_BLUR,
            widthPx: 1200,
            heightPx: 1500,
            sortOrder: 1,
          }),
        }
      );
      const attachData = (await attachRes.json()) as { error?: { message?: string } };
      if (!attachRes.ok) {
        setErrorMsg(attachData.error?.message ?? "Image uploaded to R2, but attaching failed.");
        return;
      }

      const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") ?? "";
      if (apiBase && upData.publicPath) {
        setUploadedPreviewUrl(`${apiBase}${upData.publicPath}`);
      }
      setMessage(`Uploaded to Cloudflare R2 and attached to ${selectedProduct?.title ?? "product"}.`);
      setUploadFile(null);
      await load();
    } finally {
      setUploading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em" }}>
          Catalogue &amp; Media
        </h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Author hallmarked silver SKUs in D1 and upload studio imagery directly to Cloudflare R2.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleCreate(e)}
        className="admin-card"
        style={{
          padding: 20,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Create New Product</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 10,
          }}
        >
          <input
            required
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="admin-input"
          />
          <input
            required
            placeholder="slug-kebab-case"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="admin-input"
          />
          <input
            required
            placeholder="SKU-925-NEW-01"
            value={skuCode}
            onChange={(e) => setSkuCode(e.target.value)}
            className="admin-input"
          />
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="admin-input"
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
            className="admin-input"
          >
            <option value="925">925 Sterling</option>
            <option value="990">990 Pure</option>
            <option value="999">999 Fine</option>
          </select>
          <input
            type="number"
            required
            placeholder="Net Weight (mg)"
            value={netWeightMg}
            onChange={(e) => setNetWeightMg(e.target.value)}
            className="admin-input"
          />
          <input
            type="number"
            required
            placeholder="Making (paise)"
            value={makingPaise}
            onChange={(e) => setMakingPaise(e.target.value)}
            className="admin-input"
          />
          <button type="submit" className="admin-btn-primary">
            Create Product
          </button>
        </div>
      </form>

      <form
        onSubmit={(e) => void handleUploadImage(e)}
        className="admin-card"
        style={{
          padding: 20,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
            Upload Product Image (Cloudflare R2)
          </h2>
          <span className="admin-badge">JPEG · WebP · AVIF · max 5 MB</span>
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            alignItems: "center",
          }}
        >
          <select
            value={uploadProductId}
            onChange={(e) => setUploadProductId(e.target.value)}
            className="admin-input"
            style={{ minWidth: 240, flex: "1 1 240px" }}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.slug})
              </option>
            ))}
          </select>
          <input
            type="file"
            accept="image/jpeg,image/webp,image/avif"
            onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
            className="admin-input"
            style={{ paddingTop: 7, flex: "1 1 220px" }}
          />
          <button
            type="submit"
            disabled={uploading || !uploadFile || !uploadProductId}
            className="admin-btn-primary"
          >
            {uploading ? "Uploading..." : "Upload & Attach"}
          </button>
        </div>
        {uploadedPreviewUrl ? (
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <img
              src={uploadedPreviewUrl}
              alt="Uploaded preview"
              style={{
                width: 64,
                height: 80,
                objectFit: "cover",
                borderRadius: 6,
                border: "1px solid var(--admin-border)",
              }}
            />
            <span style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>
              Live on Cloudflare R2: {uploadedPreviewUrl}
            </span>
          </div>
        ) : null}
      </form>

      {message ? (
        <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{message}</p>
      ) : null}
      {errorMsg ? (
        <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>
          {errorMsg}
        </p>
      ) : null}

      {loading ? (
        <p style={{ fontSize: 13, color: "var(--admin-ink-subtle)" }}>Loading products...</p>
      ) : (
        <DataTable
          headers={["Title", "Slug", "Purity", "Net Wt", "Price (incl. GST)", "Stock"]}
          rows={products.map((p) => [
            <strong key="t" style={{ fontWeight: 600 }}>{p.title}</strong>,
            p.slug,
            <span key="pu" className="admin-badge">{p.purity}</span>,
            formatWeightMg(p.netWeightMg),
            <strong key="pr" style={{ fontWeight: 600 }}>
              {formatInrPaise(p.indicativePrice.amountMinor)}
            </strong>,
            <span
              key="st"
              className={
                p.inStock
                  ? "admin-badge admin-badge-ok"
                  : "admin-badge admin-badge-danger"
              }
            >
              {p.inStock ? "In Stock" : "Out of Stock"}
            </span>,
          ])}
        />
      )}
    </div>
  );
}
