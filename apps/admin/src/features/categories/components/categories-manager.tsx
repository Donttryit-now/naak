"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import {
  ImageInput,
  resolveAdminMediaPreviewUrl,
} from "../../../components/ui/image-input";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";
import { formatInrPaise } from "../../../lib/config/api";
import {
  buildMergedAttributes,
  GENDER_OPTIONS,
  OCCASION_OPTIONS,
} from "../../products";
import type {
  CategoryProductSummary,
  CategoryRow,
  CollectionRow,
  ManagedGroupTarget,
} from "../types";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getStorefrontBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_STOREFRONT_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location.port === "3002") {
    return "http://localhost:3000";
  }
  return "";
}

function isProductInGroup(
  p: CategoryProductSummary,
  target: ManagedGroupTarget
): boolean {
  switch (target.kind) {
    case "category":
      return p.categoryId === target.id;
    case "collection":
      return p.primaryCollectionId === target.id;
    case "gender":
      return (p.genders ?? []).includes(target.slug);
    case "occasion":
      return (p.occasions ?? []).includes(target.slug);
  }
}

export function CategoriesManager() {
  const [cats, setCats] = useState<CategoryRow[]>([]);
  const [cols, setCols] = useState<CollectionRow[]>([]);
  const [products, setProducts] = useState<CategoryProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Two-Way Manage Products Panel
  const [managingGroup, setManagingGroup] = useState<ManagedGroupTarget | null>(null);
  const [productSearch, setProductSearch] = useState("");

  // Create Category
  const [cName, setCName] = useState("");
  const [cSlug, setCSlug] = useState("");
  const [cSlugTouched, setCSlugTouched] = useState(false);
  const [cHsn, setCHsn] = useState("711311");
  const [cReturnDays, setCReturnDays] = useState("7");
  const [cSortOrder, setCSortOrder] = useState("10");

  // Edit Category
  const [editingCat, setEditingCat] = useState<CategoryRow | null>(null);
  const [ecName, setEcName] = useState("");
  const [ecSlug, setEcSlug] = useState("");
  const [ecHsn, setEcHsn] = useState("711311");
  const [ecReturnDays, setEcReturnDays] = useState("7");
  const [ecReturnable, setEcReturnable] = useState(true);
  const [ecSortOrder, setEcSortOrder] = useState("0");
  const [ecActive, setEcActive] = useState(true);

  // Create Collection
  const [colTitle, setColTitle] = useState("");
  const [colSlug, setColSlug] = useState("");
  const [colSlugTouched, setColSlugTouched] = useState(false);
  const [colDesc, setColDesc] = useState("");
  const [colSortOrder, setColSortOrder] = useState("10");
  const [colHeroKey, setColHeroKey] = useState("");

  // Edit Collection
  const [editingCol, setEditingCol] = useState<CollectionRow | null>(null);
  const [ecolTitle, setEcolTitle] = useState("");
  const [ecolSlug, setEcolSlug] = useState("");
  const [ecolDesc, setEcolDesc] = useState("");
  const [ecolSortOrder, setEcolSortOrder] = useState("0");
  const [ecolHeroKey, setEcolHeroKey] = useState("");
  const [ecolActive, setEcolActive] = useState(true);

  const sfBase = getStorefrontBaseUrl();

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/admin/api/admin/catalogue/products", {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        categories?: CategoryRow[];
        collections?: CollectionRow[];
        items?: CategoryProductSummary[];
        error?: { message?: string };
      };
      if (!res.ok) {
        setErr(data.error?.message ?? "Failed to load categories & collections.");
        return;
      }
      setCats(data.categories ?? []);
      setCols(data.collections ?? []);
      setProducts(data.items ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function patchProduct(
    productId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setBusyProductId(productId);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(
        `/admin/api/admin/products/${encodeURIComponent(productId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const b = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(b.error?.message ?? "Failed to update product assignment.");
        return;
      }
      setMsg(successMsg);
      await load();
    } finally {
      setBusyProductId(null);
    }
  }

  function handleAddToGroup(p: CategoryProductSummary, target: ManagedGroupTarget) {
    if (target.kind === "category") {
      void patchProduct(
        p.id,
        { categoryId: target.id, hsnCode: target.defaultHsnCode },
        `Moved "${p.title}" to category "${target.title}" — synced with Products & Storefront!`
      );
      return;
    }
    if (target.kind === "collection") {
      void patchProduct(
        p.id,
        { primaryCollectionId: target.id },
        `Added "${p.title}" to collection "${target.title}" — synced with Products & Storefront!`
      );
      return;
    }
    if (target.kind === "gender") {
      const nextGenders = [...new Set([...(p.genders ?? []), target.slug])];
      void patchProduct(
        p.id,
        { attributes: buildMergedAttributes(p.attributes, nextGenders, p.occasions ?? []) },
        `Added "${p.title}" to "${target.title}" — synced with Products & /categories/${target.slug}!`
      );
      return;
    }
    const nextOccasions = [...new Set([...(p.occasions ?? []), target.slug])];
    void patchProduct(
      p.id,
      { attributes: buildMergedAttributes(p.attributes, p.genders ?? [], nextOccasions) },
      `Added "${p.title}" to "${target.title}" — synced with Products & /categories/${target.slug}!`
    );
  }

  function handleRemoveFromGroup(p: CategoryProductSummary, target: ManagedGroupTarget) {
    if (target.kind === "collection") {
      void patchProduct(
        p.id,
        { primaryCollectionId: null },
        `Removed "${p.title}" from collection "${target.title}" — product stays safe in Products.`
      );
      return;
    }
    if (target.kind === "gender") {
      const nextGenders = (p.genders ?? []).filter((g) => g !== target.slug);
      void patchProduct(
        p.id,
        { attributes: buildMergedAttributes(p.attributes, nextGenders, p.occasions ?? []) },
        `Removed "${p.title}" from "${target.title}".`
      );
      return;
    }
    if (target.kind === "occasion") {
      const nextOccasions = (p.occasions ?? []).filter((oc) => oc !== target.slug);
      void patchProduct(
        p.id,
        { attributes: buildMergedAttributes(p.attributes, p.genders ?? [], nextOccasions) },
        `Removed "${p.title}" from "${target.title}".`
      );
    }
  }

  function openEditCategory(cat: CategoryRow) {
    setEditingCat(cat);
    setEcName(cat.name);
    setEcSlug(cat.slug);
    setEcHsn(cat.defaultHsnCode);
    setEcReturnDays(String(cat.returnWindowDays));
    setEcReturnable(cat.isReturnable);
    setEcSortOrder(String(cat.sortOrder));
    setEcActive(cat.isActive);
    setMsg("");
    setErr("");
  }

  async function createCategory(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    const days = Number(cReturnDays);
    const res = await fetch("/admin/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: cName.trim(),
        slug: (cSlug.trim() || slugify(cName)).toLowerCase(),
        defaultHsnCode: cHsn.trim(),
        returnWindowDays: days,
        isReturnable: days > 0,
        sortOrder: Number(cSortOrder) || 10,
      }),
    });
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(b.error?.message ?? "Failed to create category.");
      return;
    }
    setMsg(`Category "${cName.trim()}" created & synced live to Storefront.`);
    setCName("");
    setCSlug("");
    setCSlugTouched(false);
    await load();
  }

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCat) return;
    setMsg("");
    setErr("");
    const res = await fetch(
      `/admin/api/admin/categories/${encodeURIComponent(editingCat.id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ecName.trim(),
          slug: ecSlug.trim().toLowerCase(),
          defaultHsnCode: ecHsn.trim(),
          returnWindowDays: Number(ecReturnDays),
          isReturnable: ecReturnable,
          sortOrder: Number(ecSortOrder) || 0,
          isActive: ecActive,
        }),
      }
    );
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(b.error?.message ?? "Failed to update category.");
      return;
    }
    setMsg(`Updated category "${ecName.trim()}" live on Storefront.`);
    setEditingCat(null);
    await load();
  }

  async function toggleCategory(
    cat: CategoryRow,
    field: "isActive" | "isReturnable"
  ) {
    setMsg("");
    setErr("");
    const res = await fetch(
      `/admin/api/admin/categories/${encodeURIComponent(cat.id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: !cat[field] }),
      }
    );
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(b.error?.message ?? "Update failed.");
      return;
    }
    setMsg(`Updated category "${cat.name}" live on Storefront.`);
    await load();
  }

  async function deleteCategory(cat: CategoryRow) {
    if (
      !window.confirm(
        `Delete category "${cat.name}"? (Categories with assigned products cannot be deleted — reassign products or hide instead.)`
      )
    ) {
      return;
    }
    setMsg("");
    setErr("");
    const res = await fetch(
      `/admin/api/admin/categories/${encodeURIComponent(cat.id)}`,
      { method: "DELETE" }
    );
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(b.error?.message ?? "Failed to delete category.");
      return;
    }
    if (editingCat?.id === cat.id) setEditingCat(null);
    if (managingGroup?.kind === "category" && managingGroup.id === cat.id) {
      setManagingGroup(null);
    }
    setMsg(`Deleted category "${cat.name}" and purged Storefront cache.`);
    await load();
  }

  function openEditCollection(col: CollectionRow) {
    setEditingCol(col);
    setEcolTitle(col.title);
    setEcolSlug(col.slug);
    setEcolDesc(col.description ?? "");
    setEcolSortOrder(String(col.sortOrder));
    setEcolHeroKey(col.heroMediaR2Key ?? "");
    setEcolActive(col.isActive);
    setMsg("");
    setErr("");
  }

  async function createCollection(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    const res = await fetch("/admin/api/admin/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: colTitle.trim(),
        slug: (colSlug.trim() || slugify(colTitle)).toLowerCase(),
        description: colDesc.trim(),
        sortOrder: Number(colSortOrder) || 10,
        heroMediaR2Key: colHeroKey.trim() || null,
      }),
    });
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(b.error?.message ?? "Failed to create collection.");
      return;
    }
    setMsg(`Collection "${colTitle.trim()}" created & synced live to Storefront.`);
    setColTitle("");
    setColSlug("");
    setColSlugTouched(false);
    setColDesc("");
    setColHeroKey("");
    await load();
  }

  async function saveCollection(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCol) return;
    setMsg("");
    setErr("");
    const res = await fetch(
      `/admin/api/admin/collections/${encodeURIComponent(editingCol.id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: ecolTitle.trim(),
          slug: ecolSlug.trim().toLowerCase(),
          description: ecolDesc.trim(),
          sortOrder: Number(ecolSortOrder) || 0,
          heroMediaR2Key: ecolHeroKey.trim() || null,
          isActive: ecolActive,
        }),
      }
    );
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(b.error?.message ?? "Failed to update collection.");
      return;
    }
    setMsg(`Updated collection "${ecolTitle.trim()}" live on Storefront.`);
    setEditingCol(null);
    await load();
  }

  async function toggleCollection(col: CollectionRow) {
    setMsg("");
    setErr("");
    const res = await fetch(
      `/admin/api/admin/collections/${encodeURIComponent(col.id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !col.isActive }),
      }
    );
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(b.error?.message ?? "Update failed.");
      return;
    }
    setMsg(`Updated collection "${col.title}" live on Storefront.`);
    await load();
  }

  async function deleteCollection(col: CollectionRow) {
    if (
      !window.confirm(
        `Delete collection "${col.title}"? Any products in this collection will stay safe and simply be unlinked from it.`
      )
    ) {
      return;
    }
    setMsg("");
    setErr("");
    const res = await fetch(
      `/admin/api/admin/collections/${encodeURIComponent(col.id)}`,
      { method: "DELETE" }
    );
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(b.error?.message ?? "Failed to delete collection.");
      return;
    }
    if (editingCol?.id === col.id) setEditingCol(null);
    if (managingGroup?.kind === "collection" && managingGroup.id === col.id) {
      setManagingGroup(null);
    }
    setMsg(`Deleted collection "${col.title}" and purged Storefront cache.`);
    await load();
  }

  function renderManageProductsPanel(target: ManagedGroupTarget) {
    const assigned = products.filter((p) => isProductInGroup(p, target));
    const q = productSearch.trim().toLowerCase();
    const candidates = products.filter(
      (p) =>
        !isProductInGroup(p, target) &&
        (!q ||
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          p.variants.some((v) => v.skuCode.toLowerCase().includes(q)))
    );
    const viewHref =
      target.kind === "collection"
        ? `${sfBase}/collections/${target.slug}`
        : `${sfBase}/categories/${target.slug}`;

    return (
      <section
        className="admin-card"
        style={{
          padding: 20,
          display: "flex",
          flexDirection: "column",
          gap: 16,
          borderColor: "#0b0c10",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--admin-ink-subtle)" }}>
              Two-Way Product Manager · {target.kind}
            </div>
            <h2 style={{ margin: "2px 0 0", fontSize: 18, fontWeight: 600 }}>
              {target.title} ({assigned.length} product{assigned.length === 1 ? "" : "s"})
            </h2>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <a
              href={viewHref}
              target="_blank"
              rel="noreferrer"
              className="admin-btn-outline"
              style={{ height: 32, padding: "0 10px", fontSize: 12, display: "inline-flex", alignItems: "center", textDecoration: "none" }}
            >
              View Page ↗
            </a>
            <button
              type="button"
              className="admin-btn-outline"
              style={{ height: 32, fontSize: 12 }}
              onClick={() => {
                setManagingGroup(null);
                setProductSearch("");
              }}
            >
              Close
            </button>
          </div>
        </div>

        <p style={{ margin: 0, fontSize: 12.5, color: "var(--admin-ink-subtle)" }}>
          Every change here updates the single master product record in D1 — synced instantly with <strong>Products &amp; R2 Media</strong> and the live Storefront page.
        </p>

        {/* Currently Assigned Products */}
        {assigned.length === 0 ? (
          <p
            style={{
              margin: 0,
              padding: 14,
              borderRadius: 8,
              background: "#fafafa",
              border: "1px dashed var(--admin-border)",
              fontSize: 12.5,
              color: "var(--admin-ink-subtle)",
            }}
          >
            No products assigned to <strong>{target.title}</strong> yet. Add products below.
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
              gap: 10,
            }}
          >
            {assigned.map((p) => {
              const thumb = resolveAdminMediaPreviewUrl(p.thumbnailR2Key);
              return (
                <div
                  key={p.id}
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    border: "1px solid var(--admin-border)",
                    background: "#fafafa",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={p.title}
                        style={{
                          width: 48,
                          height: 56,
                          objectFit: "cover",
                          borderRadius: 6,
                          border: "1px solid var(--admin-border)",
                          background: "#eaecef",
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div style={{ width: 48, height: 56, borderRadius: 6, background: "#eaecef", flexShrink: 0 }} />
                    )}
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={p.title}
                      >
                        {p.title}
                      </div>
                      <div style={{ fontSize: 11.5, marginTop: 2 }}>
                        {formatInrPaise(p.indicativePricePaise)} · {p.purity}
                      </div>
                      {p.status !== "ACTIVE" ? (
                        <span className="admin-badge admin-badge-warn" style={{ marginTop: 3 }}>
                          {p.status}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {target.kind === "category" ? (
                    <select
                      aria-label={`Move ${p.title} to another category`}
                      disabled={busyProductId === p.id}
                      value={p.categoryId}
                      onChange={(e) => {
                        const dest = cats.find((c) => c.id === e.target.value);
                        if (dest && dest.id !== p.categoryId) {
                          void patchProduct(
                            p.id,
                            { categoryId: dest.id, hsnCode: dest.defaultHsnCode },
                            `Moved "${p.title}" to "${dest.name}".`
                          );
                        }
                      }}
                      className="admin-input"
                      style={{ height: 30, fontSize: 11.5 }}
                    >
                      {cats.map((c) => (
                        <option key={c.id} value={c.id}>
                          Category: {c.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <button
                      type="button"
                      disabled={busyProductId === p.id}
                      className="admin-btn-outline"
                      style={{ height: 28, fontSize: 11.5, color: "var(--admin-danger-ink)" }}
                      onClick={() => handleRemoveFromGroup(p, target)}
                    >
                      {busyProductId === p.id ? "Updating..." : "Remove from page"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Add Existing Product Picker */}
        <div
          style={{
            borderTop: "1px dashed var(--admin-border)",
            paddingTop: 14,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <strong style={{ fontSize: 12.5 }}>
              + {target.kind === "category" ? "Move Existing Product into this Category" : "Add Existing Products"}
            </strong>
            <input
              placeholder="Search products by title, slug, or SKU..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              className="admin-input"
              style={{ maxWidth: 280, height: 32, fontSize: 12 }}
            />
          </div>
          <div
            style={{
              maxHeight: 240,
              overflowY: "auto",
              border: "1px solid var(--admin-border)",
              borderRadius: 8,
              background: "#fff",
            }}
          >
            {candidates.length === 0 ? (
              <p style={{ margin: 0, padding: 14, fontSize: 12.5, color: "var(--admin-ink-subtle)" }}>
                No more matching products to add.
              </p>
            ) : (
              candidates.map((p) => {
                const thumb = resolveAdminMediaPreviewUrl(p.thumbnailR2Key);
                const curCat = cats.find((c) => c.id === p.categoryId)?.name;
                return (
                  <div
                    key={p.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "8px 12px",
                      borderBottom: "1px solid var(--admin-border)",
                    }}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={p.title}
                        style={{
                          width: 34,
                          height: 40,
                          objectFit: "cover",
                          borderRadius: 4,
                          border: "1px solid var(--admin-border)",
                          background: "#eaecef",
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div style={{ width: 34, height: 40, borderRadius: 4, background: "#eaecef", flexShrink: 0 }} />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {p.title}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>
                        {formatInrPaise(p.indicativePricePaise)} · {p.purity} · {curCat ?? "Uncategorized"}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyProductId === p.id}
                      className="admin-btn-primary"
                      style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
                      onClick={() => handleAddToGroup(p, target)}
                    >
                      {busyProductId === p.id
                        ? "Saving..."
                        : target.kind === "category"
                          ? "Move Here"
                          : "+ Add"}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>
          Categories, Collections &amp; Tags
        </h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Single Product Master + Two-Way Management — assign products here or in <strong>Products</strong> and both update in real time.
        </p>
      </div>

      <InfoBar
        title="Real-Time Two-Way Sync (Zero Duplicate Products)"
        description="Categories set GST HSN & return policy (1 per product). Collections, Gender (Women/Men/Kids), and Occasion (Marriages/Housewarming/Festivals) let any product appear on multiple Storefront pages at once. Click 'Manage Products' on any row below to curate its live page visually."
        affects={["/categories/*", "/collections/*", "Gender & Occasion Pages", "GST & Returns"]}
      />

      {msg ? (
        <p
          style={{
            margin: 0,
            padding: "10px 12px",
            borderRadius: 6,
            background: "#ecfdf5",
            border: "1px solid #a7f3d0",
            color: "var(--admin-success-ink)",
            fontSize: 13,
          }}
        >
          {msg}
        </p>
      ) : null}
      {err ? (
        <p
          role="alert"
          style={{
            margin: 0,
            padding: "10px 12px",
            borderRadius: 6,
            background: "var(--admin-danger-bg)",
            border: "1px solid var(--admin-danger-border)",
            color: "var(--admin-danger-ink)",
            fontSize: 13,
          }}
        >
          {err}
        </p>
      ) : null}

      {managingGroup ? renderManageProductsPanel(managingGroup) : null}

      {/* ---- GENDER & OCCASION STOREFRONT PAGES ---- */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
          Gender &amp; Occasion Pages (Shop by Gender &amp; Shop by Occasion)
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            gap: 12,
          }}
        >
          {[
            ...GENDER_OPTIONS.map((g) => ({
              kind: "gender" as const,
              slug: g.slug,
              title: g.label,
              groupLabel: "Gender",
            })),
            ...OCCASION_OPTIONS.map((oc) => ({
              kind: "occasion" as const,
              slug: oc.slug,
              title: oc.label,
              groupLabel: "Occasion",
            })),
          ].map((item) => {
            const count = products.filter((p) =>
              item.kind === "gender"
                ? (p.genders ?? []).includes(item.slug)
                : (p.occasions ?? []).includes(item.slug)
            ).length;
            return (
              <div
                key={`${item.kind}-${item.slug}`}
                className="admin-card"
                style={{
                  padding: 14,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{item.title}</span>
                  <span className="admin-badge">{item.groupLabel}</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>
                  /categories/{item.slug} · <strong>{count}</strong> product{count === 1 ? "" : "s"}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="admin-btn-primary"
                    style={{ height: 30, padding: "0 10px", fontSize: 12, flex: 1 }}
                    onClick={() => {
                      setProductSearch("");
                      setManagingGroup({
                        kind: item.kind,
                        slug: item.slug,
                        title: item.title,
                      });
                    }}
                  >
                    Manage Products
                  </button>
                  <a
                    href={`${sfBase}/categories/${item.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="admin-btn-outline"
                    style={{ height: 30, padding: "0 8px", fontSize: 12, display: "inline-flex", alignItems: "center", textDecoration: "none" }}
                  >
                    ↗
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---- CATEGORIES ---- */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
          Categories ({cats.length})
        </h2>

        {editingCat ? (
          <form
            onSubmit={(e) => void saveCategory(e)}
            className="admin-card"
            style={{
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              borderColor: "#0b0c10",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 14 }}>Edit Category: {editingCat.name}</strong>
              <button
                type="button"
                className="admin-btn-outline"
                style={{ height: 28 }}
                onClick={() => setEditingCat(null)}
              >
                Cancel
              </button>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: 12,
              }}
            >
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Category Name *</span>
                <input required value={ecName} onChange={(e) => setEcName(e.target.value)} className="admin-input" />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>URL Slug *</span>
                <input required value={ecSlug} onChange={(e) => setEcSlug(e.target.value)} className="admin-input" />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Default HSN Code *</span>
                <input required value={ecHsn} onChange={(e) => setEcHsn(e.target.value)} className="admin-input" />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Return Window (days) *</span>
                <input type="number" min={0} max={90} required value={ecReturnDays} onChange={(e) => setEcReturnDays(e.target.value)} className="admin-input" />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Sort Order</span>
                <input type="number" min={0} max={9999} value={ecSortOrder} onChange={(e) => setEcSortOrder(e.target.value)} className="admin-input" />
              </label>
            </div>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
                <input type="checkbox" checked={ecReturnable} onChange={(e) => setEcReturnable(e.target.checked)} />
                Returnable
              </label>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
                <input type="checkbox" checked={ecActive} onChange={(e) => setEcActive(e.target.checked)} />
                Active (visible on Storefront)
              </label>
              <button type="submit" className="admin-btn-primary">
                Save Category Changes
              </button>
            </div>
          </form>
        ) : null}

        <form
          onSubmit={(e) => void createCategory(e)}
          className="admin-card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div style={{ fontSize: 13, fontWeight: 600 }}>Add New Category</div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))",
              gap: 10,
              alignItems: "end",
            }}
          >
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Category Name *</span>
              <input
                required
                placeholder="e.g. Toe Rings"
                value={cName}
                onChange={(e) => {
                  const next = e.target.value;
                  setCName(next);
                  if (!cSlugTouched) setCSlug(slugify(next));
                }}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>URL Slug *</span>
              <input
                required
                placeholder="e.g. toe-rings"
                value={cSlug}
                onChange={(e) => {
                  setCSlugTouched(true);
                  setCSlug(e.target.value);
                }}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Default HSN Code *</span>
              <input
                required
                placeholder="711311"
                value={cHsn}
                onChange={(e) => setCHsn(e.target.value)}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>
                Return Window (days) *
                <InfoTip text="0 days disables returns for this category." />
              </span>
              <input
                type="number"
                min={0}
                max={90}
                required
                value={cReturnDays}
                onChange={(e) => setCReturnDays(e.target.value)}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Sort Order</span>
              <input
                type="number"
                min={0}
                max={9999}
                value={cSortOrder}
                onChange={(e) => setCSortOrder(e.target.value)}
                className="admin-input"
              />
            </label>
            <button type="submit" className="admin-btn-primary" style={{ height: 38 }}>
              Add Category
            </button>
          </div>
        </form>

        {loading ? (
          <p style={{ fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Loading categories...
          </p>
        ) : (
          <DataTable
            headers={["Order", "Name & Slug", "HSN", "Products", "Return Policy", "Status", "Actions"]}
            rows={cats.map((c) => [
              String(c.sortOrder),
              <div key="n">
                <strong>{c.name}</strong>
                <div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
                  /categories/{c.slug}
                </div>
              </div>,
              c.defaultHsnCode,
              <span key="pc" className="admin-badge">
                {c.productCount}
              </span>,
              <button
                key="r"
                type="button"
                className="admin-btn-outline"
                style={{ height: 28, fontSize: 12 }}
                onClick={() => void toggleCategory(c, "isReturnable")}
              >
                {c.isReturnable ? `Yes · ${c.returnWindowDays}d` : "Non-returnable"}
              </button>,
              <button
                key="a"
                type="button"
                className="admin-btn-outline"
                style={{ height: 28, fontSize: 12 }}
                onClick={() => void toggleCategory(c, "isActive")}
              >
                {c.isActive ? "Active" : "Hidden"}
              </button>,
              <div key="act" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="admin-btn-primary"
                  style={{ height: 28, fontSize: 12, padding: "0 10px" }}
                  onClick={() => {
                    setProductSearch("");
                    setManagingGroup({
                      kind: "category",
                      id: c.id,
                      slug: c.slug,
                      title: c.name,
                      defaultHsnCode: c.defaultHsnCode,
                    });
                  }}
                >
                  Products
                </button>
                <button
                  type="button"
                  className="admin-btn-outline"
                  style={{ height: 28, fontSize: 12 }}
                  onClick={() => openEditCategory(c)}
                >
                  Edit
                </button>
                <a
                  href={`${sfBase}/categories/${c.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn-outline"
                  style={{ height: 28, fontSize: 12, display: "inline-flex", alignItems: "center", textDecoration: "none", padding: "0 8px" }}
                >
                  View ↗
                </a>
                <button
                  type="button"
                  className="admin-btn-outline"
                  style={{ height: 28, fontSize: 12, color: "var(--admin-danger-ink)" }}
                  onClick={() => void deleteCategory(c)}
                >
                  Delete
                </button>
              </div>,
            ])}
          />
        )}
      </section>

      {/* ---- COLLECTIONS ---- */}
      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
          Collections ({cols.length})
        </h2>

        {editingCol ? (
          <form
            onSubmit={(e) => void saveCollection(e)}
            className="admin-card"
            style={{
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              borderColor: "#0b0c10",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: 14 }}>Edit Collection: {editingCol.title}</strong>
              <button
                type="button"
                className="admin-btn-outline"
                style={{ height: 28 }}
                onClick={() => setEditingCol(null)}
              >
                Cancel
              </button>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 12,
              }}
            >
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Collection Title *</span>
                <input required value={ecolTitle} onChange={(e) => setEcolTitle(e.target.value)} className="admin-input" />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>URL Slug *</span>
                <input required value={ecolSlug} onChange={(e) => setEcolSlug(e.target.value)} className="admin-input" />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Sort Order</span>
                <input type="number" min={0} max={9999} value={ecolSortOrder} onChange={(e) => setEcolSortOrder(e.target.value)} className="admin-input" />
              </label>
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Description</span>
              <textarea
                rows={2}
                value={ecolDesc}
                onChange={(e) => setEcolDesc(e.target.value)}
                className="admin-input"
                style={{ height: "auto", padding: 10 }}
              />
            </label>
            <ImageInput
              label="Hero Banner Image (Path or Upload from Device)"
              value={ecolHeroKey}
              purpose="COLLECTION_HERO"
              placeholder="/images/... or collections/... or upload from device"
              onChange={setEcolHeroKey}
            />
            <div style={{ display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5 }}>
                <input type="checkbox" checked={ecolActive} onChange={(e) => setEcolActive(e.target.checked)} />
                Active (visible on Storefront)
              </label>
              <button type="submit" className="admin-btn-primary">
                Save Collection Changes
              </button>
            </div>
          </form>
        ) : null}

        <form
          onSubmit={(e) => void createCollection(e)}
          className="admin-card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div style={{ fontSize: 13, fontWeight: 600 }}>Add New Collection</div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
              gap: 10,
              alignItems: "end",
            }}
          >
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Collection Title *</span>
              <input
                required
                placeholder="e.g. Festive Silver 2026"
                value={colTitle}
                onChange={(e) => {
                  const next = e.target.value;
                  setColTitle(next);
                  if (!colSlugTouched) setColSlug(slugify(next));
                }}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>URL Slug *</span>
              <input
                required
                placeholder="e.g. festive-silver-2026"
                value={colSlug}
                onChange={(e) => {
                  setColSlugTouched(true);
                  setColSlug(e.target.value);
                }}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Sort Order</span>
              <input
                type="number"
                min={0}
                max={9999}
                value={colSortOrder}
                onChange={(e) => setColSortOrder(e.target.value)}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Description</span>
              <input
                placeholder="Short collection summary"
                value={colDesc}
                onChange={(e) => setColDesc(e.target.value)}
                className="admin-input"
              />
            </label>
          </div>
          <ImageInput
            compact
            label="Hero Banner Image (optional — Path or Upload from Device)"
            value={colHeroKey}
            purpose="COLLECTION_HERO"
            placeholder="/images/... or collections/... or upload from device"
            onChange={setColHeroKey}
          />
          <button type="submit" className="admin-btn-primary" style={{ width: "fit-content" }}>
            Add Collection
          </button>
        </form>

        <DataTable
          headers={["Banner", "Order", "Title & Slug", "Description", "Products", "Status", "Actions"]}
          rows={cols.map((col) => {
            const thumb = resolveAdminMediaPreviewUrl(col.heroMediaR2Key);
            return [
              thumb ? (
                <img
                  key="img"
                  src={thumb}
                  alt={col.title}
                  style={{
                    width: 56,
                    height: 36,
                    objectFit: "cover",
                    borderRadius: 4,
                    border: "1px solid var(--admin-border)",
                    background: "#eaecef",
                  }}
                />
              ) : (
                <span key="img" style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>
                  None
                </span>
              ),
              String(col.sortOrder),
              <div key="t">
                <strong>{col.title}</strong>
                <div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
                  /collections/{col.slug}
                </div>
              </div>,
              col.description ?? "—",
              <span key="pc" className="admin-badge">
                {col.productCount}
              </span>,
              <button
                key="a"
                type="button"
                className="admin-btn-outline"
                style={{ height: 28, fontSize: 12 }}
                onClick={() => void toggleCollection(col)}
              >
                {col.isActive ? "Active" : "Hidden"}
              </button>,
              <div key="act" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="admin-btn-primary"
                  style={{ height: 28, fontSize: 12, padding: "0 10px" }}
                  onClick={() => {
                    setProductSearch("");
                    setManagingGroup({
                      kind: "collection",
                      id: col.id,
                      slug: col.slug,
                      title: col.title,
                    });
                  }}
                >
                  Products
                </button>
                <button
                  type="button"
                  className="admin-btn-outline"
                  style={{ height: 28, fontSize: 12 }}
                  onClick={() => openEditCollection(col)}
                >
                  Edit
                </button>
                <a
                  href={`${sfBase}/collections/${col.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn-outline"
                  style={{ height: 28, fontSize: 12, display: "inline-flex", alignItems: "center", textDecoration: "none", padding: "0 8px" }}
                >
                  View ↗
                </a>
                <button
                  type="button"
                  className="admin-btn-outline"
                  style={{ height: 28, fontSize: 12, color: "var(--admin-danger-ink)" }}
                  onClick={() => void deleteCollection(col)}
                >
                  Delete
                </button>
              </div>,
            ];
          })}
        />
      </section>
    </div>
  );
}
