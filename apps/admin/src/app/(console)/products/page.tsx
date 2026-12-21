"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";
import { formatInrPaise, formatWeightMg } from "../../../lib/config/api";

const TINY_WEBP_BLUR =
  "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=";

interface AdminProductItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  categoryId: string;
  primaryCollectionId: string | null;
  hsnCode: string;
  purity: "925" | "990" | "999";
  inventoryMode: "SKU_QUANTITY" | "TAGGED_PIECE";
  makingChargeMode: "FLAT_PAISE" | "PER_GRAM_PAISE" | "PERCENT_BPS";
  makingChargeValue: number;
  stoneChargePaise: number;
  referenceNetWeightMg: number;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  thumbnailR2Key: string | null;
  indicativePricePaise: number;
  totalAvailableQty: number;
  variants: Array<{ id: string; skuCode: string; sizeLabel: string; availableQty: number }>;
}

interface AdminCat {
  id: string;
  slug: string;
  name: string;
}

function resolvePreview(key: string | null): string | null {
  if (!key) return null;
  if (key.startsWith("/") || key.startsWith("http")) return key;
  const base = (process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim() || "/v1/media").replace(/\/+$/, "");
  return `${base}/${key.replace(/^\/+/, "")}`;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProductItem[]>([]);
  const [categories, setCategories] = useState<AdminCat[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Edit existing product state
  const [editing, setEditing] = useState<AdminProductItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editMakingMode, setEditMakingMode] = useState<"FLAT_PAISE" | "PER_GRAM_PAISE" | "PERCENT_BPS">("FLAT_PAISE");
  const [editMakingVal, setEditMakingVal] = useState("0");
  const [editStoneRupees, setEditStoneRupees] = useState("0");
  const [editStatus, setEditStatus] = useState<"ACTIVE" | "DRAFT" | "ARCHIVED">("ACTIVE");

  // Create form state
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [purity, setPurity] = useState<"925" | "990" | "999">("925");
  const [netWeightGrams, setNetWeightGrams] = useState("10.0");
  const [makingMode, setMakingMode] = useState<"FLAT_PAISE" | "PER_GRAM_PAISE" | "PERCENT_BPS">("FLAT_PAISE");
  const [makingRupeesOrPct, setMakingRupeesOrPct] = useState("500");
  const [skuCode, setSkuCode] = useState("");

  // R2 upload state
  const [uploadProductId, setUploadProductId] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/admin/api/admin/catalogue/products", { cache: "no-store" });
      const data = (await res.json()) as {
        items?: AdminProductItem[];
        categories?: AdminCat[];
        error?: { message?: string };
      };
      if (!res.ok) {
        setErr(data.error?.message ?? "Unable to load catalogue.");
        return;
      }
      const list = data.items ?? [];
      setProducts(list);
      if (list[0] && !uploadProductId) setUploadProductId(list[0].id);
      const cats = data.categories ?? [];
      setCategories(cats);
      if (cats[0] && !categoryId) setCategoryId(cats[0].id);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function openEdit(p: AdminProductItem) {
    setEditing(p);
    setEditTitle(p.title);
    setEditSubtitle(p.subtitle ?? "");
    setEditDesc(p.description);
    setEditMakingMode(p.makingChargeMode);
    setEditMakingVal(
      p.makingChargeMode === "PERCENT_BPS"
        ? String(p.makingChargeValue / 100)
        : String(p.makingChargeValue / 100)
    );
    setEditStoneRupees(String(p.stoneChargePaise / 100));
    setEditStatus(p.status);
    setMsg("");
    setErr("");
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setMsg("");
    setErr("");
    const mInt = Math.round(Number(editMakingVal) * 100);
    const sInt = Math.round(Number(editStoneRupees) * 100);
    const res = await fetch(`/admin/api/admin/products/${encodeURIComponent(editing.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle.trim(),
        subtitle: editSubtitle.trim() || null,
        description: editDesc.trim(),
        makingChargeMode: editMakingMode,
        makingChargeValue: mInt,
        stoneChargePaise: sInt,
        status: editStatus,
      }),
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? "Failed to update product.");
      return;
    }
    setMsg(`Updated "${editTitle.trim()}" live on D1 & Storefront.`);
    setEditing(null);
    await load();
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    const weightMg = Math.round(Number(netWeightGrams) * 1000);
    const makingValue = Math.round(Number(makingRupeesOrPct) * 100);
    const res = await fetch("/admin/api/admin/products", {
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
        makingChargeMode: makingMode,
        makingChargeValue: makingValue,
        stoneChargePaise: 0,
        referenceWeight: { grossMg: weightMg, lessMg: 0, netMg: weightMg },
        attributes: {},
        status: "ACTIVE",
        variants: [
          {
            skuCode: skuCode.trim().toUpperCase(),
            title: "Standard",
            sizeLabel: "Standard",
            weight: { grossMg: weightMg, lessMg: 0, netMg: weightMg },
            makingChargeOverridePaise: null,
            stoneChargePaise: 0,
            sortOrder: 1,
          },
        ],
      }),
    });
    const data = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(data.error?.message ?? "Failed to create product.");
      return;
    }
    setMsg(`Created "${title.trim()}" live on D1.`);
    setTitle("");
    setSlug("");
    setSkuCode("");
    await load();
  }

  async function handleUploadImage(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadProductId || !uploadFile) return;
    setUploading(true);
    setMsg("");
    setErr("");
    try {
      const fd = new FormData();
      fd.append("file", uploadFile);
      const upRes = await fetch("/admin/api/admin/media/upload?purpose=PRODUCT_MEDIA", {
        method: "POST",
        body: fd,
      });
      const upData = (await upRes.json()) as {
        r2Key?: string;
        mimeType?: "image/jpeg" | "image/webp" | "image/avif";
        error?: { message?: string };
      };
      if (!upRes.ok || !upData.r2Key || !upData.mimeType) {
        setErr(upData.error?.message ?? "R2 upload failed.");
        return;
      }
      const p = products.find((item) => item.id === uploadProductId);
      const attRes = await fetch(`/admin/api/admin/products/${encodeURIComponent(uploadProductId)}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: null,
          r2Key400w: upData.r2Key,
          r2Key800w: upData.r2Key,
          r2Key1800w: upData.r2Key,
          mimeType: upData.mimeType,
          altText: p?.title ?? "Silver jewellery",
          blurDataUrl: TINY_WEBP_BLUR,
          widthPx: 1200,
          heightPx: 1500,
          sortOrder: 0,
        }),
      });
      const attData = (await attRes.json()) as { error?: { message?: string } };
      if (!attRes.ok) {
        setErr(attData.error?.message ?? "Uploaded to R2, failed to attach.");
        return;
      }
      setMsg(`Uploaded studio image to Cloudflare R2 and attached to "${p?.title ?? "product"}".`);
      setUploadFile(null);
      await load();
    } finally {
      setUploading(false);
    }
  }

  const visible = products.filter((p) => {
    const q = search.trim().toLowerCase();
    return !q || p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q);
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Products &amp; R2 Media</h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          All active, draft, and archived products—edit making charges, stone charges, purity copy, and studio imagery.
        </p>
      </div>

      <InfoBar
        title="How Silver Product Pricing Is Calculated"
        description="You never hardcode a final price. Enter net silver weight (grams), purity (925 / 990 / 999), making charge (Flat ₹, ₹ per gram, or % of metal), and stone charge (₹). Our backend multiplies live silver rate/g × weight + making + stone + 3% GST automatically."
        affects={["Storefront Cards & PDP", "Live Checkout Quote", "GST Invoices"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      {editing ? (
        <form onSubmit={(e) => void saveEdit(e)} className="admin-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12, borderColor: "#0b0c10" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Editing: {editing.title} ({editing.slug})</h2>
            <button type="button" className="admin-btn-outline" onClick={() => setEditing(null)}>Cancel</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Title</span>
              <input required value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Subtitle</span>
              <input value={editSubtitle} onChange={(e) => setEditSubtitle(e.target.value)} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Making Mode <InfoTip text="FLAT_PAISE = fixed ₹ per item. PER_GRAM_PAISE = ₹ per net gram. PERCENT_BPS = % of metal value." /></span>
              <select value={editMakingMode} onChange={(e) => setEditMakingMode(e.target.value as typeof editMakingMode)} className="admin-input">
                <option value="FLAT_PAISE">Flat ₹</option>
                <option value="PER_GRAM_PAISE">₹ per gram</option>
                <option value="PERCENT_BPS">% of metal value</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Making Value ({editMakingMode === "PERCENT_BPS" ? "%" : "₹"})</span>
              <input type="number" step="0.01" required value={editMakingVal} onChange={(e) => setEditMakingVal(e.target.value)} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Stone Charge (₹)</span>
              <input type="number" step="0.01" required value={editStoneRupees} onChange={(e) => setEditStoneRupees(e.target.value)} className="admin-input" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Visibility Status <InfoTip text="ACTIVE shows on Storefront. DRAFT hides from shoppers. ARCHIVED retires permanently from listings." /></span>
              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as typeof editStatus)} className="admin-input">
                <option value="ACTIVE">ACTIVE</option>
                <option value="DRAFT">DRAFT</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </label>
          </div>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span>Description</span>
            <textarea rows={2} required value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="admin-input" style={{ height: "auto", padding: 10 }} />
          </label>
          <button type="submit" className="admin-btn-primary" style={{ width: "fit-content" }}>Save Changes to Live Store</button>
        </form>
      ) : null}

      <form onSubmit={(e) => void handleCreate(e)} className="admin-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Create New Product</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
          <input required placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} className="admin-input" />
          <input required placeholder="slug-kebab-case" value={slug} onChange={(e) => setSlug(e.target.value)} className="admin-input" />
          <input required placeholder="SKU-925-NEW-01" value={skuCode} onChange={(e) => setSkuCode(e.target.value)} className="admin-input" />
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="admin-input">
            {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
          </select>
          <select value={purity} onChange={(e) => setPurity(e.target.value as "925" | "990" | "999")} className="admin-input">
            <option value="925">925 Sterling</option>
            <option value="990">990 Pure</option>
            <option value="999">999 Fine</option>
          </select>
          <input type="number" step="0.01" required placeholder="Net Weight (g)" value={netWeightGrams} onChange={(e) => setNetWeightGrams(e.target.value)} className="admin-input" />
          <select value={makingMode} onChange={(e) => setMakingMode(e.target.value as typeof makingMode)} className="admin-input">
            <option value="FLAT_PAISE">Making: Flat ₹</option>
            <option value="PER_GRAM_PAISE">Making: ₹/g</option>
            <option value="PERCENT_BPS">Making: %</option>
          </select>
          <input type="number" step="0.01" required placeholder="Making Value" value={makingRupeesOrPct} onChange={(e) => setMakingRupeesOrPct(e.target.value)} className="admin-input" />
          <button type="submit" className="admin-btn-primary">Create Product</button>
        </div>
      </form>

      <form onSubmit={(e) => void handleUploadImage(e)} className="admin-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Upload Studio Image (Cloudflare R2)</h2>
          <span className="admin-badge">JPEG · WebP · AVIF · max 5 MB</span>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <select value={uploadProductId} onChange={(e) => setUploadProductId(e.target.value)} className="admin-input" style={{ flex: "1 1 240px" }}>
            {products.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.slug})</option>)}
          </select>
          <input type="file" accept="image/jpeg,image/webp,image/avif" onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)} className="admin-input" style={{ paddingTop: 7, flex: "1 1 220px" }} />
          <button type="submit" disabled={uploading || !uploadFile || !uploadProductId} className="admin-btn-primary">
            {uploading ? "Uploading..." : "Upload & Attach"}
          </button>
        </div>
      </form>

      <input
        placeholder="Filter products by title or slug..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="admin-input"
        style={{ maxWidth: 360 }}
      />

      {loading ? (
        <p style={{ fontSize: 13, color: "var(--admin-ink-subtle)" }}>Loading full catalogue...</p>
      ) : (
        <DataTable
          headers={["Image", "Product", "Purity", "Net Wt", "Making", "Est. Price (incl. GST)", "Stock", "Status", "Edit"]}
          rows={visible.map((p) => {
            const thumb = resolvePreview(p.thumbnailR2Key);
            const makingText =
              p.makingChargeMode === "FLAT_PAISE"
                ? formatInrPaise(p.makingChargeValue)
                : p.makingChargeMode === "PER_GRAM_PAISE"
                  ? `${formatInrPaise(p.makingChargeValue)}/g`
                  : `${(p.makingChargeValue / 100).toFixed(2)}%`;
            return [
              thumb ? (
                <img key="img" src={thumb} alt={p.title} style={{ width: 38, height: 48, objectFit: "cover", borderRadius: 4, border: "1px solid var(--admin-border)" }} />
              ) : (
                <span key="img" style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>None</span>
              ),
              <div key="t"><div style={{ fontWeight: 600 }}>{p.title}</div><div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>{p.slug}</div></div>,
              <span key="pu" className="admin-badge">{p.purity}</span>,
              formatWeightMg(p.referenceNetWeightMg),
              makingText,
              <strong key="pr">{formatInrPaise(p.indicativePricePaise)}</strong>,
              String(p.totalAvailableQty),
              <span key="st" className={p.status === "ACTIVE" ? "admin-badge admin-badge-ok" : "admin-badge admin-badge-warn"}>{p.status}</span>,
              <button key="ed" type="button" className="admin-btn-outline" style={{ height: 28 }} onClick={() => openEdit(p)}>Edit</button>,
            ];
          })}
        />
      )}
    </div>
  );
}
