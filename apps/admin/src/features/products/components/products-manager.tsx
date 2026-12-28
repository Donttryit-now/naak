"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import {
  extractImageFilesFromClipboard,
  ImageInput,
  resolveAdminMediaPreviewUrl,
} from "../../../components/ui/image-input";
import {
  MultiImageInput,
  uploadMultipleAdminImages,
  type UploadedImageItem,
} from "../../../components/ui/multi-image-input";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";
import { formatInrPaise, formatWeightMg } from "../../../lib/config/api";
import {
  buildUpdatedShelfPayloads,
  extractProductShelves,
  type CmsBlock,
  type ShelfDescriptor,
} from "../../content";
import {
  buildMergedAttributes,
  GENDER_OPTIONS,
  OCCASION_OPTIONS,
} from "../taxonomy-helpers";
import type {
  AdminCategoryOption,
  AdminCollectionOption,
  AdminProductItem,
  MakingChargeMode,
  ProductImageMime,
  ProductStatus,
  SilverPurity,
} from "../types";

const TINY_WEBP_BLUR =
  "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=";

function inferImageMime(pathOrKey: string): ProductImageMime {
  const lower = pathOrKey.split("?")[0]?.toLowerCase() ?? "";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".avif")) return "image/avif";
  return "image/jpeg";
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function suggestSku(title: string, purity: SilverPurity): string {
  const code = title
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 14);
  return code ? `SKU-${purity}-${code}` : "";
}

function formatMaking(mode: MakingChargeMode, value: number): string {
  if (mode === "FLAT_PAISE") return formatInrPaise(value);
  if (mode === "PER_GRAM_PAISE") return `${formatInrPaise(value)}/g`;
  return `${(value / 100).toFixed(2)}%`;
}

function formatApiError(
  error: { message?: string; issues?: Array<{ path?: string; message?: string }> } | undefined,
  fallback: string
): string {
  const base = error?.message || fallback;
  if (Array.isArray(error?.issues) && error.issues.length > 0) {
    const details = error.issues
      .map((i) => `${i.path ?? "field"}: ${i.message ?? "invalid"}`)
      .join(" · ");
    return `${base} (${details})`;
  }
  return base;
}

export function ProductsManager() {
  const [products, setProducts] = useState<AdminProductItem[]>([]);
  const [categories, setCategories] = useState<AdminCategoryOption[]>([]);
  const [collections, setCollections] = useState<AdminCollectionOption[]>([]);
  const [cmsBlocks, setCmsBlocks] = useState<CmsBlock[]>([]);
  const [shelves, setShelves] = useState<ShelfDescriptor[]>([]);
  const [onlineStoreId, setOnlineStoreId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ProductStatus>("ALL");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Create form state
  const [showCreate, setShowCreate] = useState(true);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [skuCode, setSkuCode] = useState("");
  const [skuTouched, setSkuTouched] = useState(false);
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [purity, setPurity] = useState<SilverPurity>("925");
  const [netWeightGrams, setNetWeightGrams] = useState("10.0");
  const [makingMode, setMakingMode] = useState<MakingChargeMode>("FLAT_PAISE");
  const [makingVal, setMakingVal] = useState("500");
  const [stoneRupees, setStoneRupees] = useState("0");
  const [initialStock, setInitialStock] = useState("10");
  const [createImages, setCreateImages] = useState<UploadedImageItem[]>([]);
  const [createUploading, setCreateUploading] = useState(false);
  const [createUploadingCount, setCreateUploadingCount] = useState(0);
  const [createUploadErr, setCreateUploadErr] = useState("");
  const [createShelfIds, setCreateShelfIds] = useState<string[]>([]);
  const [createGenders, setCreateGenders] = useState<string[]>([]);
  const [createOccasions, setCreateOccasions] = useState<string[]>([]);

  // Edit & Gallery Manager state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editCollectionId, setEditCollectionId] = useState("");
  const [editPurity, setEditPurity] = useState<SilverPurity>("925");
  const [editNetWeightG, setEditNetWeightG] = useState("0");
  const [editMakingMode, setEditMakingMode] = useState<MakingChargeMode>("FLAT_PAISE");
  const [editMakingVal, setEditMakingVal] = useState("0");
  const [editStoneRupees, setEditStoneRupees] = useState("0");
  const [editStatus, setEditStatus] = useState<ProductStatus>("ACTIVE");
  const [editOnlineStock, setEditOnlineStock] = useState("0");
  const [editShelfIds, setEditShelfIds] = useState<string[]>([]);
  const [editGenders, setEditGenders] = useState<string[]>([]);
  const [editOccasions, setEditOccasions] = useState<string[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [savingStock, setSavingStock] = useState(false);

  // Gallery add image state (inside Edit panel)
  const [newMediaKey, setNewMediaKey] = useState("");
  const [newMediaMime, setNewMediaMime] = useState<ProductImageMime | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [editUploadingCount, setEditUploadingCount] = useState(0);
  const [editUploadErr, setEditUploadErr] = useState("");

  const editing = editingId
    ? products.find((p) => p.id === editingId) ?? null
    : null;

  async function load(): Promise<AdminProductItem[]> {
    setLoading(true);
    try {
      const [res, cmsRes] = await Promise.all([
        fetch("/admin/api/admin/catalogue/products", { cache: "no-store" }),
        fetch("/admin/api/admin/content/blocks", { cache: "no-store" }),
      ]);
      const data = (await res.json()) as {
        onlineStoreId?: string | null;
        items?: AdminProductItem[];
        categories?: AdminCategoryOption[];
        collections?: AdminCollectionOption[];
        error?: { message?: string };
      };
      if (!res.ok) {
        setErr(data.error?.message ?? "Unable to load catalogue.");
        return [];
      }
      if (cmsRes.ok) {
        const cmsData = (await cmsRes.json()) as { items?: CmsBlock[] };
        const blockList = cmsData.items ?? [];
        setCmsBlocks(blockList);
        setShelves(extractProductShelves(blockList));
      }
      const list = data.items ?? [];
      setProducts(list);
      setOnlineStoreId(data.onlineStoreId ?? null);
      const cats = data.categories ?? [];
      setCategories(cats);
      if (cats[0] && !categoryId) setCategoryId(cats[0].id);
      setCollections(data.collections ?? []);
      return list;
    } finally {
      setLoading(false);
    }
  }

  async function syncProductShelves(
    productId: string,
    selectedSectionIds: string[]
  ): Promise<void> {
    const updates = buildUpdatedShelfPayloads(
      cmsBlocks,
      shelves,
      productId,
      new Set(selectedSectionIds)
    );
    await Promise.all(
      updates.map((u) =>
        fetch(`/admin/api/admin/content/blocks/${encodeURIComponent(u.slug)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sectionType: u.sectionType,
            title: u.title,
            payload: u.payload,
            isPublished: u.isPublished,
          }),
        })
      )
    );
  }

  function toggleId(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  useEffect(() => {
    void load();
  }, []);

  function openEdit(p: AdminProductItem) {
    setEditingId(p.id);
    setEditTitle(p.title);
    setEditSubtitle(p.subtitle ?? "");
    setEditDesc(p.description);
    setEditCategoryId(p.categoryId);
    setEditCollectionId(p.primaryCollectionId ?? "");
    setEditPurity(p.purity);
    setEditNetWeightG((p.referenceNetWeightMg / 1000).toFixed(2));
    setEditMakingMode(p.makingChargeMode);
    setEditMakingVal(String(p.makingChargeValue / 100));
    setEditStoneRupees(String(p.stoneChargePaise / 100));
    setEditStatus(p.status);
    setEditOnlineStock(String(p.onlineAvailableQty));
    setEditShelfIds(
      shelves.filter((s) => s.productIds.includes(p.id)).map((s) => s.sectionId)
    );
    setEditGenders(
      (p.genders ?? []).filter((g) => GENDER_OPTIONS.some((o) => o.slug === g))
    );
    setEditOccasions(
      (p.occasions ?? []).filter((oc) => OCCASION_OPTIONS.some((o) => o.slug === oc))
    );
    setNewMediaKey("");
    setNewMediaMime(null);
    setEditUploadErr("");
    setMsg("");
    setErr("");
  }

  async function handleUploadCreateImages(files: File[]) {
    if (files.length === 0) return;
    const remaining = Math.max(0, 16 - createImages.length);
    const batch = files.slice(0, remaining);
    if (batch.length === 0) {
      setCreateUploadErr("Maximum of 16 images reached.");
      return;
    }
    setCreateUploading(true);
    setCreateUploadingCount(batch.length);
    setCreateUploadErr("");
    try {
      const { uploaded, errors } = await uploadMultipleAdminImages(
        batch,
        "PRODUCT_MEDIA"
      );
      if (uploaded.length > 0) {
        setCreateImages((prev) => [...prev, ...uploaded].slice(0, 16));
      }
      if (errors.length > 0) {
        setCreateUploadErr(errors.join(" · "));
      }
    } finally {
      setCreateUploading(false);
      setCreateUploadingCount(0);
    }
  }

  function handleCreateFormPaste(e: React.ClipboardEvent<HTMLFormElement>) {
    if (creating || createUploading) return;
    const files = extractImageFilesFromClipboard(e.clipboardData);
    if (files.length === 0) return;
    e.preventDefault();
    void handleUploadCreateImages(files);
  }

  function handleMoveCreateImage(fromIndex: number, toIndex: number) {
    setCreateImages((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      if (moved) next.splice(toIndex, 0, moved);
      return next;
    });
  }

  function handleSetCreatePrimary(index: number) {
    handleMoveCreateImage(index, 0);
  }

  function handleRemoveCreateImage(index: number) {
    setCreateImages((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleUploadAndAttachEditImages(files: File[]) {
    if (!editing || files.length === 0) return;
    setMediaBusy(true);
    setEditUploadingCount(files.length);
    setEditUploadErr("");
    setMsg("");
    setErr("");
    try {
      const { uploaded, errors } = await uploadMultipleAdminImages(
        files,
        "PRODUCT_MEDIA"
      );
      const startSortOrder = editing.media.length;
      let attachedCount = 0;
      const attachErrors: string[] = [...errors];

      for (let idx = 0; idx < uploaded.length; idx++) {
        const item = uploaded[idx]!;
        const res = await fetch(
          `/admin/api/admin/products/${encodeURIComponent(editing.id)}/media`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              variantId: null,
              r2Key400w: item.r2Key,
              r2Key800w: item.r2Key,
              r2Key1800w: item.r2Key,
              mimeType: item.mimeType as ProductImageMime,
              altText: editing.title,
              blurDataUrl: TINY_WEBP_BLUR,
              widthPx: 1200,
              heightPx: 1500,
              sortOrder: startSortOrder + idx,
            }),
          }
        );
        const body = (await res.json()) as {
          error?: { message?: string; issues?: Array<{ path?: string; message?: string }> };
        };
        if (!res.ok) {
          attachErrors.push(formatApiError(body.error, "Failed to attach image."));
        } else {
          attachedCount += 1;
        }
      }

      if (attachedCount > 0) {
        setMsg(
          `Added ${attachedCount} photo${attachedCount === 1 ? "" : "s"} to "${editing.title}" — live on Storefront!`
        );
        await load();
      }
      if (attachErrors.length > 0) {
        setEditUploadErr(attachErrors.join(" · "));
      }
    } finally {
      setMediaBusy(false);
      setEditUploadingCount(0);
    }
  }

  function handleEditCardPaste(e: React.ClipboardEvent<HTMLDivElement>) {
    if (!editing || mediaBusy) return;
    const files = extractImageFilesFromClipboard(e.clipboardData);
    if (files.length === 0) return;
    e.preventDefault();
    void handleUploadAndAttachEditImages(files);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setMsg("");
    setErr("");
    try {
      const finalSlug = (slug.trim() || slugify(title)).toLowerCase();
      const finalSku = (skuCode.trim() || suggestSku(title, purity)).toUpperCase();
      const weightMg = Math.round(Number(netWeightGrams) * 1000);
      const makingValue = Math.round(Number(makingVal) * 100);
      const stonePaise = Math.round(Number(stoneRupees || "0") * 100);
      const cat = categories.find((c) => c.id === categoryId);
      const hsnCode = cat?.defaultHsnCode ?? (purity === "925" ? "711311" : "711411");

      const res = await fetch("/admin/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: finalSlug,
          title: title.trim(),
          subtitle: subtitle.trim() || null,
          description:
            description.trim() ||
            `${title.trim()} crafted in hallmarked ${purity} silver.`,
          categoryId,
          primaryCollectionId: collectionId || null,
          hsnCode,
          purity,
          inventoryMode: "SKU_QUANTITY",
          makingChargeMode: makingMode,
          makingChargeValue: makingValue,
          stoneChargePaise: stonePaise,
          referenceWeight: { grossMg: weightMg, lessMg: 0, netMg: weightMg },
          attributes: buildMergedAttributes({}, createGenders, createOccasions),
          status: "ACTIVE",
          variants: [
            {
              skuCode: finalSku,
              title: "Standard",
              sizeLabel: "Standard",
              weight: { grossMg: weightMg, lessMg: 0, netMg: weightMg },
              makingChargeOverridePaise: null,
              stoneChargePaise: stonePaise,
              sortOrder: 1,
            },
          ],
          media: createImages.map((img, idx) => ({
            variantId: null,
            r2Key400w: img.r2Key,
            r2Key800w: img.r2Key,
            r2Key1800w: img.r2Key,
            mimeType: (img.mimeType as ProductImageMime) || inferImageMime(img.r2Key),
            altText: title.trim(),
            blurDataUrl: TINY_WEBP_BLUR,
            widthPx: 1200,
            heightPx: 1500,
            sortOrder: idx,
          })),
        }),
      });

      const data = (await res.json()) as {
        product?: { id: string; variants?: Array<{ id: string }> };
        error?: { message?: string; issues?: Array<{ path?: string; message?: string }> };
      };
      if (!res.ok) {
        setErr(formatApiError(data.error, "Failed to create product."));
        return;
      }

      const initQty = Math.max(0, Math.floor(Number(initialStock || "0")));
      const createdVariantId = data.product?.variants?.[0]?.id;
      if (initQty > 0 && onlineStoreId && createdVariantId) {
        await fetch("/admin/api/admin/inventory/balances", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            variantId: createdVariantId,
            storeId: onlineStoreId,
            availableQty: initQty,
          }),
        });
      }

      const createdProductId = data.product?.id;
      if (createdProductId && createShelfIds.length > 0) {
        await syncProductShelves(createdProductId, createShelfIds);
      }

      setMsg(
        `Created "${title.trim()}"${initQty > 0 ? ` with ${initQty} in online stock` : ""} — live on Storefront!`
      );
      setTitle("");
      setSlug("");
      setSlugTouched(false);
      setSkuCode("");
      setSkuTouched(false);
      setSubtitle("");
      setDescription("");
      setCreateImages([]);
      setCreateUploadErr("");
      setCreateShelfIds([]);
      setCreateGenders([]);
      setCreateOccasions([]);
      await load();
    } finally {
      setCreating(false);
    }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setMsg("");
    setErr("");
    try {
      const mInt = Math.round(Number(editMakingVal) * 100);
      const sInt = Math.round(Number(editStoneRupees) * 100);
      const netMg = Math.round(Number(editNetWeightG) * 1000);
      const lessMg = editing.referenceLessWeightMg;
      const cat = categories.find((c) => c.id === editCategoryId);
      const res = await fetch(
        `/admin/api/admin/products/${encodeURIComponent(editing.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editTitle.trim(),
            subtitle: editSubtitle.trim() || null,
            description: editDesc.trim(),
            categoryId: editCategoryId,
            primaryCollectionId: editCollectionId || null,
            hsnCode: cat?.defaultHsnCode ?? editing.hsnCode,
            purity: editPurity,
            referenceWeight: {
              grossMg: netMg + lessMg,
              lessMg,
              netMg,
            },
            makingChargeMode: editMakingMode,
            makingChargeValue: mInt,
            stoneChargePaise: sInt,
            attributes: buildMergedAttributes(
              editing.attributes,
              editGenders,
              editOccasions
            ),
            status: editStatus,
          }),
        }
      );
      const body = (await res.json()) as {
        error?: { message?: string; issues?: Array<{ path?: string; message?: string }> };
      };
      if (!res.ok) {
        setErr(formatApiError(body.error, "Failed to update product."));
        return;
      }
      await syncProductShelves(editing.id, editShelfIds);
      setMsg(`Saved "${editTitle.trim()}" — live price, details & homepage shelves synced!`);
      await load();
    } finally {
      setSavingEdit(false);
    }
  }

  async function saveOnlineStock() {
    if (!editing || !onlineStoreId) return;
    const primaryVariant = editing.variants[0];
    if (!primaryVariant) return;
    setSavingStock(true);
    setMsg("");
    setErr("");
    try {
      const qty = Math.max(0, Math.floor(Number(editOnlineStock || "0")));
      const res = await fetch("/admin/api/admin/inventory/balances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: primaryVariant.id,
          storeId: onlineStoreId,
          availableQty: qty,
        }),
      });
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to update online stock.");
        return;
      }
      setMsg(`Updated online stock for "${editing.title}" to ${qty}.`);
      await load();
    } finally {
      setSavingStock(false);
    }
  }

  async function handleAddGalleryImage() {
    if (!editing || !newMediaKey.trim()) return;
    setMediaBusy(true);
    setMsg("");
    setErr("");
    try {
      const keyOrPath = newMediaKey.trim();
      const mimeType = newMediaMime ?? inferImageMime(keyOrPath);
      const res = await fetch(
        `/admin/api/admin/products/${encodeURIComponent(editing.id)}/media`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            variantId: null,
            r2Key400w: keyOrPath,
            r2Key800w: keyOrPath,
            r2Key1800w: keyOrPath,
            mimeType,
            altText: editing.title,
            blurDataUrl: TINY_WEBP_BLUR,
            widthPx: 1200,
            heightPx: 1500,
            sortOrder: 0,
          }),
        }
      );
      const body = (await res.json()) as {
        error?: { message?: string; issues?: Array<{ path?: string; message?: string }> };
      };
      if (!res.ok) {
        setErr(formatApiError(body.error, "Failed to attach image."));
        return;
      }
      setNewMediaKey("");
      setNewMediaMime(null);
      setMsg(`Added new PRIMARY image to "${editing.title}" — live on Storefront!`);
      await load();
    } finally {
      setMediaBusy(false);
    }
  }

  async function handleSetPrimaryMedia(mediaId: string) {
    if (!editing) return;
    setMediaBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(
        `/admin/api/admin/products/${encodeURIComponent(editing.id)}/media/${encodeURIComponent(mediaId)}`,
        { method: "PATCH" }
      );
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to set primary image.");
        return;
      }
      setMsg("Primary product image updated live!");
      await load();
    } finally {
      setMediaBusy(false);
    }
  }

  async function handleDeleteMedia(mediaId: string) {
    if (!editing) return;
    if (!window.confirm("Remove this image from the product gallery?")) return;
    setMediaBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(
        `/admin/api/admin/products/${encodeURIComponent(editing.id)}/media/${encodeURIComponent(mediaId)}`,
        { method: "DELETE" }
      );
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to remove image.");
        return;
      }
      setMsg("Image removed and storefront thumbnail refreshed.");
      await load();
    } finally {
      setMediaBusy(false);
    }
  }

  async function handleDeleteProduct(p: AdminProductItem) {
    if (
      !window.confirm(
        `Delete "${p.title}" permanently? (Products with past orders cannot be deleted — archive them instead.)`
      )
    ) {
      return;
    }
    setMsg("");
    setErr("");
    const res = await fetch(
      `/admin/api/admin/products/${encodeURIComponent(p.id)}`,
      { method: "DELETE" }
    );
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? "Failed to delete product.");
      return;
    }
    if (editingId === p.id) setEditingId(null);
    setMsg(`Deleted "${p.title}" and purged storefront cache.`);
    await load();
  }

  const visible = products.filter((p) => {
    if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    return (
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      p.variants.some((v) => v.skuCode.toLowerCase().includes(q))
    );
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>
            Products &amp; R2 Media
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Full real-time catalogue control — create, edit, price, manage stock, reorder/delete photos, and delete unused products.
          </p>
        </div>
        <button
          type="button"
          className={showCreate ? "admin-btn-outline" : "admin-btn-primary"}
          onClick={() => setShowCreate((v) => !v)}
        >
          {showCreate ? "Hide Create Form" : "+ Create Product"}
        </button>
      </div>

      <InfoBar
        title="100% Exact Live Silver Pricing (Zero Drift)"
        description="Admin and Storefront now share the exact same integer-paise calculation using your live silver rate, net weight, making charge, stone charge, and effective-dated HSN GST schedule. Changes immediately update D1, card_summary_json, and purge the edge cache."
        affects={["Storefront Cards & PDP", "Live Checkout Quote", "GST Invoices"]}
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

      {/* Edit Product + Stock + Full Gallery Manager */}
      {editing ? (
        <div
          className="admin-card"
          onPaste={handleEditCardPaste}
          style={{
            padding: 20,
            display: "flex",
            flexDirection: "column",
            gap: 18,
            borderColor: "#0b0c10",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
                Editing: {editing.title}
              </h2>
              <div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
                {editing.slug} · Live Price:{" "}
                <strong>{formatInrPaise(editing.indicativePricePaise)}</strong> (incl. GST)
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="admin-btn-outline"
                style={{ color: "var(--admin-danger-ink)" }}
                onClick={() => void handleDeleteProduct(editing)}
              >
                Delete Product
              </button>
              <button
                type="button"
                className="admin-btn-outline"
                onClick={() => setEditingId(null)}
              >
                Close
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => void saveEdit(e)}
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
                gap: 10,
              }}
            >
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Title</span>
                <input
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="admin-input"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Subtitle</span>
                <input
                  value={editSubtitle}
                  onChange={(e) => setEditSubtitle(e.target.value)}
                  className="admin-input"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Category</span>
                <select
                  value={editCategoryId}
                  onChange={(e) => setEditCategoryId(e.target.value)}
                  className="admin-input"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Collection</span>
                <select
                  value={editCollectionId}
                  onChange={(e) => setEditCollectionId(e.target.value)}
                  className="admin-input"
                >
                  <option value="">None</option>
                  {collections.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.title}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Purity</span>
                <select
                  value={editPurity}
                  onChange={(e) => setEditPurity(e.target.value as SilverPurity)}
                  className="admin-input"
                >
                  <option value="925">925 Sterling</option>
                  <option value="990">990 Pure</option>
                  <option value="999">999 Fine</option>
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>
                  Net Weight (g)
                  <InfoTip text="Updates reference net weight and syncs single-variant weight so live checkout quotes match." />
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.1"
                  required
                  value={editNetWeightG}
                  onChange={(e) => setEditNetWeightG(e.target.value)}
                  className="admin-input"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Making Mode</span>
                <select
                  value={editMakingMode}
                  onChange={(e) => setEditMakingMode(e.target.value as MakingChargeMode)}
                  className="admin-input"
                >
                  <option value="FLAT_PAISE">Flat ₹</option>
                  <option value="PER_GRAM_PAISE">₹ per gram</option>
                  <option value="PERCENT_BPS">% of metal value</option>
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Making Value ({editMakingMode === "PERCENT_BPS" ? "%" : "₹"})</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editMakingVal}
                  onChange={(e) => setEditMakingVal(e.target.value)}
                  className="admin-input"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Stone Charge (₹)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editStoneRupees}
                  onChange={(e) => setEditStoneRupees(e.target.value)}
                  className="admin-input"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Status</span>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ProductStatus)}
                  className="admin-input"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </label>
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Description</span>
              <textarea
                rows={2}
                required
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="admin-input"
                style={{ height: "auto", padding: 10 }}
              />
            </label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 500 }}>Shop by Gender</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {GENDER_OPTIONS.map((g) => (
                    <label
                      key={g.slug}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "6px 10px",
                        borderRadius: 6,
                        border: "1px solid var(--admin-border)",
                        background: editGenders.includes(g.slug) ? "#f4f4f5" : "#fff",
                        fontSize: 12.5,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={editGenders.includes(g.slug)}
                        onChange={() =>
                          setEditGenders((prev) => toggleId(prev, g.slug))
                        }
                      />
                      <span>{g.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 500 }}>Shop by Occasion</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {OCCASION_OPTIONS.map((oc) => (
                    <label
                      key={oc.slug}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "6px 10px",
                        borderRadius: 6,
                        border: "1px solid var(--admin-border)",
                        background: editOccasions.includes(oc.slug) ? "#f4f4f5" : "#fff",
                        fontSize: 12.5,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={editOccasions.includes(oc.slug)}
                        onChange={() =>
                          setEditOccasions((prev) => toggleId(prev, oc.slug))
                        }
                      />
                      <span>{oc.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
            {shelves.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 500 }}>
                  Show on Homepage Sections
                  <InfoTip text="Checked shelves pin this product directly on your Storefront homepage. You can also see thumbnails & reorder them in Storefront Content → Homepage Builder." />
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  {shelves.map((shelf) => (
                    <label
                      key={shelf.sectionId}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "6px 10px",
                        borderRadius: 6,
                        border: "1px solid var(--admin-border)",
                        background: editShelfIds.includes(shelf.sectionId) ? "#f4f4f5" : "#fff",
                        fontSize: 12.5,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={editShelfIds.includes(shelf.sectionId)}
                        onChange={() =>
                          setEditShelfIds((prev) => toggleId(prev, shelf.sectionId))
                        }
                      />
                      <span>{shelf.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ) : null}
            <button
              type="submit"
              disabled={savingEdit}
              className="admin-btn-primary"
              style={{ width: "fit-content" }}
            >
              {savingEdit ? "Saving..." : "Save Product Details"}
            </button>
          </form>

          {/* Online Stock Control */}
          {editing.inventoryMode === "SKU_QUANTITY" && onlineStoreId ? (
            <div
              style={{
                paddingTop: 14,
                borderTop: "1px solid var(--admin-border)",
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                alignItems: "flex-end",
              }}
            >
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Online Warehouse Stock ({editing.variants[0]?.skuCode ?? "SKU"})</span>
                <input
                  type="number"
                  min="0"
                  value={editOnlineStock}
                  onChange={(e) => setEditOnlineStock(e.target.value)}
                  className="admin-input"
                  style={{ width: 150 }}
                />
              </label>
              <button
                type="button"
                disabled={savingStock}
                className="admin-btn-outline"
                onClick={() => void saveOnlineStock()}
              >
                {savingStock ? "Updating..." : "Update Online Stock"}
              </button>
              <span
                className={
                  editing.inStock
                    ? "admin-badge admin-badge-ok"
                    : "admin-badge admin-badge-danger"
                }
                style={{ marginBottom: 8 }}
              >
                {editing.inStock ? "IN STOCK ONLINE" : "OUT OF STOCK ONLINE"}
              </span>
            </div>
          ) : null}

          {/* Product Gallery Manager */}
          <div
            style={{
              paddingTop: 14,
              borderTop: "1px solid var(--admin-border)",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              Product Photos ({editing.media.length})
              <InfoTip text="The first photo marked PRIMARY is shown on Storefront cards and Explore Collection. Delete broken/old photos or promote any image to PRIMARY in one click." />
            </div>

            {editing.media.length > 0 ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
                  gap: 10,
                }}
              >
                {editing.media.map((m, idx) => {
                  const preview = resolveAdminMediaPreviewUrl(m.r2Key400w);
                  const isPrimary = idx === 0;
                  return (
                    <div
                      key={m.id}
                      style={{
                        border: `1px solid ${isPrimary ? "#0b0c10" : "var(--admin-border)"}`,
                        borderRadius: 8,
                        padding: 10,
                        background: "#fafafa",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        {preview ? (
                          <img
                            src={preview}
                            alt={m.altText}
                            style={{
                              width: 58,
                              height: 58,
                              objectFit: "cover",
                              borderRadius: 6,
                              border: "1px solid var(--admin-border)",
                              background: "#eaecef",
                              flexShrink: 0,
                            }}
                          />
                        ) : null}
                        <div style={{ minWidth: 0, flex: 1 }}>
                          {isPrimary ? (
                            <span className="admin-badge admin-badge-ok">PRIMARY</span>
                          ) : (
                            <span className="admin-badge">Gallery #{idx + 1}</span>
                          )}
                          <div
                            title={m.r2Key400w}
                            style={{
                              fontSize: 11,
                              color: "var(--admin-ink-subtle)",
                              marginTop: 4,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {m.r2Key400w}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        {!isPrimary ? (
                          <button
                            type="button"
                            disabled={mediaBusy}
                            className="admin-btn-outline"
                            style={{ height: 28, fontSize: 11.5, flex: 1 }}
                            onClick={() => void handleSetPrimaryMedia(m.id)}
                          >
                            Set Primary
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={mediaBusy}
                          className="admin-btn-outline"
                          style={{
                            height: 28,
                            fontSize: 11.5,
                            color: "var(--admin-danger-ink)",
                          }}
                          onClick={() => void handleDeleteMedia(m.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--admin-ink-subtle)" }}>
                No photos attached yet. Add one below by path or upload from your device.
              </p>
            )}

            <div
              style={{
                padding: 12,
                borderRadius: 8,
                background: "#fff",
                border: "1px solid var(--admin-border)",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <MultiImageInput
                label="Paste, Drop, or Upload More Photos"
                tip="Press Ctrl+V anywhere in this Edit panel with a copied image or screenshot — it uploads and attaches to this product immediately."
                items={editing.media.map((m) => ({
                  r2Key: m.r2Key400w,
                  mimeType: inferImageMime(m.r2Key400w),
                }))}
                showGrid={false}
                onUploadFiles={handleUploadAndAttachEditImages}
                uploading={mediaBusy}
                uploadingCount={editUploadingCount}
                maxImages={16}
                disabled={mediaBusy}
                error={editUploadErr}
              />
              <div
                style={{
                  paddingTop: 10,
                  borderTop: "1px dashed var(--admin-border)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <ImageInput
                  compact
                  label="Or add by existing image path (sets as PRIMARY)"
                  value={newMediaKey}
                  purpose="PRODUCT_MEDIA"
                  placeholder="/images/... or products/... or paste image"
                  onChange={(val) => {
                    setNewMediaKey(val);
                    setNewMediaMime(null);
                  }}
                  onUploaded={({ r2Key, mimeType }) => {
                    setNewMediaKey(r2Key);
                    setNewMediaMime(mimeType as ProductImageMime);
                    setMsg("Image uploaded to R2. Click 'Add Image' to set it as PRIMARY.");
                  }}
                />
                <button
                  type="button"
                  disabled={mediaBusy || !newMediaKey.trim()}
                  className="admin-btn-primary"
                  style={{ width: "fit-content", height: 32, fontSize: 12 }}
                  onClick={() => void handleAddGalleryImage()}
                >
                  {mediaBusy ? "Saving..." : "Add Image"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Create New Product (Single-step with Image + Initial Stock) */}
      {showCreate ? (
        <form
          onSubmit={(e) => void handleCreate(e)}
          onPaste={handleCreateFormPaste}
          className="admin-card"
          style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
            Create New Product
          </h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
              gap: 12,
            }}
          >
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Product Title *</span>
              <input
                required
                placeholder="e.g. Royal 925 Kada"
                value={title}
                onChange={(e) => {
                  const next = e.target.value;
                  setTitle(next);
                  if (!slugTouched) setSlug(slugify(next));
                  if (!skuTouched) setSkuCode(suggestSku(next, purity));
                }}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>URL Slug *</span>
              <input
                required
                placeholder="e.g. royal-925-kada"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>SKU Code *</span>
              <input
                required
                placeholder="e.g. SKU-925-NEW-01"
                value={skuCode}
                onChange={(e) => {
                  setSkuTouched(true);
                  setSkuCode(e.target.value);
                }}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Category *</span>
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
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Collection (optional)</span>
              <select
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="admin-input"
              >
                <option value="">None</option>
                {collections.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.title}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Silver Purity *</span>
              <select
                value={purity}
                onChange={(e) => setPurity(e.target.value as SilverPurity)}
                className="admin-input"
              >
                <option value="925">925 Sterling</option>
                <option value="990">990 Pure</option>
                <option value="999">999 Fine</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Net Silver Weight (g) *</span>
              <input
                type="number"
                step="0.01"
                min="0.1"
                required
                placeholder="e.g. 10.0"
                value={netWeightGrams}
                onChange={(e) => setNetWeightGrams(e.target.value)}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Making Charge Mode</span>
              <select
                value={makingMode}
                onChange={(e) => setMakingMode(e.target.value as MakingChargeMode)}
                className="admin-input"
              >
                <option value="FLAT_PAISE">Flat ₹</option>
                <option value="PER_GRAM_PAISE">₹ per gram</option>
                <option value="PERCENT_BPS">% of metal value</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>
                Making Charge ({makingMode === "PERCENT_BPS" ? "%" : "₹"}) *
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                placeholder={makingMode === "PERCENT_BPS" ? "e.g. 12" : "e.g. 500"}
                value={makingVal}
                onChange={(e) => setMakingVal(e.target.value)}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Stone Charge (₹)</span>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 0"
                value={stoneRupees}
                onChange={(e) => setStoneRupees(e.target.value)}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Initial Online Stock Qty</span>
              <input
                type="number"
                min="0"
                placeholder="e.g. 10"
                value={initialStock}
                onChange={(e) => setInitialStock(e.target.value)}
                className="admin-input"
              />
            </label>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Subtitle (optional)</span>
              <input
                placeholder="e.g. Handcrafted everyday sterling ring"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="admin-input"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span style={{ fontWeight: 500 }}>Description (optional)</span>
              <input
                placeholder="Short product description shown on PDP"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="admin-input"
              />
            </label>
          </div>
          <MultiImageInput
            label="Product Images"
            tip="Add up to 16 photos. Paste an image directly with Ctrl+V anywhere in this form (just like pasting in chat), drag & drop, or upload multiple files. The first image marked PRIMARY appears on storefront cards."
            items={createImages}
            onUploadFiles={handleUploadCreateImages}
            onRemove={handleRemoveCreateImage}
            onSetPrimary={handleSetCreatePrimary}
            onMove={handleMoveCreateImage}
            uploading={createUploading}
            uploadingCount={createUploadingCount}
            maxImages={16}
            disabled={creating}
            error={createUploadErr}
          />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 500 }}>Shop by Gender (optional)</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {GENDER_OPTIONS.map((g) => (
                  <label
                    key={g.slug}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 10px",
                      borderRadius: 6,
                      border: "1px solid var(--admin-border)",
                      background: createGenders.includes(g.slug) ? "#f4f4f5" : "#fff",
                      fontSize: 12.5,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={createGenders.includes(g.slug)}
                      onChange={() =>
                        setCreateGenders((prev) => toggleId(prev, g.slug))
                      }
                    />
                    <span>{g.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 500 }}>Shop by Occasion (optional)</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {OCCASION_OPTIONS.map((oc) => (
                  <label
                    key={oc.slug}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 10px",
                      borderRadius: 6,
                      border: "1px solid var(--admin-border)",
                      background: createOccasions.includes(oc.slug) ? "#f4f4f5" : "#fff",
                      fontSize: 12.5,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={createOccasions.includes(oc.slug)}
                      onChange={() =>
                        setCreateOccasions((prev) => toggleId(prev, oc.slug))
                      }
                    />
                    <span>{oc.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          {shelves.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 500 }}>
                Show on Homepage Sections (optional)
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                {shelves.map((shelf) => (
                  <label
                    key={shelf.sectionId}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 10px",
                      borderRadius: 6,
                      border: "1px solid var(--admin-border)",
                      background: createShelfIds.includes(shelf.sectionId) ? "#f4f4f5" : "#fff",
                      fontSize: 12.5,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={createShelfIds.includes(shelf.sectionId)}
                      onChange={() =>
                        setCreateShelfIds((prev) => toggleId(prev, shelf.sectionId))
                      }
                    />
                    <span>{shelf.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}
          <button
            type="submit"
            disabled={creating || createUploading}
            className="admin-btn-primary"
            style={{ width: "fit-content" }}
          >
            {createUploading
              ? "Uploading images..."
              : creating
                ? "Creating..."
                : "Create Product Live"}
          </button>
        </form>
      ) : null}

      {/* Filter Toolbar */}
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        <input
          placeholder="Filter by title, slug, or SKU..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="admin-input"
          style={{ maxWidth: 340, flex: "1 1 220px" }}
        />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {(["ALL", "ACTIVE", "DRAFT", "ARCHIVED"] as const).map((st) => (
            <button
              key={st}
              type="button"
              className={
                statusFilter === st ? "admin-btn-primary" : "admin-btn-outline"
              }
              style={{ height: 32, padding: "0 12px", fontSize: 12 }}
              onClick={() => setStatusFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p style={{ fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Loading full catalogue...
        </p>
      ) : (
        <DataTable
          headers={[
            "Image",
            "Product",
            "Purity",
            "Net Wt",
            "Making",
            "Price (incl. GST)",
            "Stock",
            "Status",
            "Actions",
          ]}
          rows={visible.map((p) => {
            const thumb = resolveAdminMediaPreviewUrl(p.thumbnailR2Key);
            return [
              thumb ? (
                <img
                  key="img"
                  src={thumb}
                  alt={p.title}
                  style={{
                    width: 40,
                    height: 50,
                    objectFit: "cover",
                    borderRadius: 4,
                    border: "1px solid var(--admin-border)",
                    background: "#eaecef",
                  }}
                />
              ) : (
                <span
                  key="img"
                  style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}
                >
                  None
                </span>
              ),
              <div key="t">
                <div style={{ fontWeight: 600 }}>{p.title}</div>
                <div style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
                  {p.slug} · {p.media.length} photo{p.media.length === 1 ? "" : "s"}
                </div>
                {shelves.some((s) => s.productIds.includes(p.id)) ? (
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>
                    {shelves
                      .filter((s) => s.productIds.includes(p.id))
                      .map((s) => (
                        <span key={s.sectionId} className="admin-badge" style={{ fontSize: 10 }}>
                          {s.label}
                        </span>
                      ))}
                  </div>
                ) : null}
              </div>,
              <span key="pu" className="admin-badge">
                {p.purity}
              </span>,
              formatWeightMg(p.referenceNetWeightMg),
              formatMaking(p.makingChargeMode, p.makingChargeValue),
              <strong key="pr">{formatInrPaise(p.indicativePricePaise)}</strong>,
              <div key="stk" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <strong>{p.onlineAvailableQty} online</strong>
                {p.totalAvailableQty !== p.onlineAvailableQty ? (
                  <span style={{ fontSize: 10.5, color: "var(--admin-ink-subtle)" }}>
                    {p.totalAvailableQty} total
                  </span>
                ) : null}
              </div>,
              <span
                key="st"
                className={
                  p.status === "ACTIVE"
                    ? "admin-badge admin-badge-ok"
                    : "admin-badge admin-badge-warn"
                }
              >
                {p.status}
              </span>,
              <div key="act" style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="admin-btn-outline"
                  style={{ height: 28, fontSize: 12 }}
                  onClick={() => openEdit(p)}
                >
                  Edit / Photos
                </button>
                <button
                  type="button"
                  className="admin-btn-outline"
                  style={{
                    height: 28,
                    fontSize: 12,
                    color: "var(--admin-danger-ink)",
                  }}
                  onClick={() => void handleDeleteProduct(p)}
                >
                  Delete
                </button>
              </div>,
            ];
          })}
        />
      )}
    </div>
  );
}
