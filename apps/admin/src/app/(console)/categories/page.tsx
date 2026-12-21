"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";

interface CatRow {
  id: string;
  slug: string;
  name: string;
  defaultHsnCode: string;
  returnWindowDays: number;
  isReturnable: boolean;
  sortOrder: number;
  isActive: boolean;
}

interface ColRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  heroMediaR2Key: string | null;
  sortOrder: number;
  isActive: boolean;
}

export default function AdminCategoriesPage() {
  const [cats, setCats] = useState<CatRow[]>([]);
  const [cols, setCols] = useState<ColRow[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // New Category
  const [cName, setCName] = useState("");
  const [cSlug, setCSlug] = useState("");
  const [cHsn, setCHsn] = useState("711311");
  const [cReturnDays, setCReturnDays] = useState("7");

  // New Collection
  const [colTitle, setColTitle] = useState("");
  const [colSlug, setColSlug] = useState("");
  const [colDesc, setColDesc] = useState("");

  async function load() {
    const res = await fetch("/admin/api/admin/catalogue/products", { cache: "no-store" });
    const data = (await res.json()) as { categories?: CatRow[]; collections?: ColRow[]; error?: { message?: string } };
    if (!res.ok) {
      setErr(data.error?.message ?? "Failed to load categories.");
      return;
    }
    setCats(data.categories ?? []);
    setCols(data.collections ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createCategory(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr("");
    const res = await fetch("/admin/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: cName.trim(),
        slug: cSlug.trim().toLowerCase(),
        defaultHsnCode: cHsn.trim(),
        returnWindowDays: Number(cReturnDays),
        isReturnable: Number(cReturnDays) > 0,
      }),
    });
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(b.error?.message ?? "Failed."); return; }
    setMsg(`Category "${cName}" created.`);
    setCName(""); setCSlug("");
    await load();
  }

  async function toggleCategory(cat: CatRow, field: "isActive" | "isReturnable") {
    setMsg(""); setErr("");
    const res = await fetch(`/admin/api/admin/categories/${encodeURIComponent(cat.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: !cat[field] }),
    });
    if (!res.ok) { setErr("Update failed."); return; }
    setMsg(`Updated category "${cat.name}".`);
    await load();
  }

  async function createCollection(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr("");
    const res = await fetch("/admin/api/admin/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: colTitle.trim(), slug: colSlug.trim().toLowerCase(), description: colDesc.trim() }),
    });
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(b.error?.message ?? "Failed."); return; }
    setMsg(`Collection "${colTitle}" created.`);
    setColTitle(""); setColSlug(""); setColDesc("");
    await load();
  }

  async function toggleCollection(col: ColRow) {
    setMsg(""); setErr("");
    const res = await fetch(`/admin/api/admin/collections/${encodeURIComponent(col.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !col.isActive }),
    });
    if (!res.ok) { setErr("Update failed."); return; }
    setMsg(`Updated collection "${col.title}".`);
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Categories &amp; Collections</h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Control taxonomy, GST HSN defaults, return windows, and editorial collections.
        </p>
      </div>

      <InfoBar
        title="Silver GST HSN & Return Policy Control"
        description="HSN 711311 covers silver jewellery (3% GST) and 711411 covers silverware/pooja articles (3% GST). Disabling 'Returnable' blocks customer return requests for hygiene-sensitive categories like earrings automatically on the backend."
        affects={["Storefront Navigation", "GST Tax Rate", "Return Eligibility"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Categories ({cats.length})</h2>
        <form onSubmit={(e) => void createCategory(e)} className="admin-card" style={{ padding: 16, display: "flex", flexWrap: "wrap", gap: 10 }}>
          <input required placeholder="Category Name" value={cName} onChange={(e) => setCName(e.target.value)} className="admin-input" />
          <input required placeholder="slug-kebab" value={cSlug} onChange={(e) => setCSlug(e.target.value)} className="admin-input" />
          <input required placeholder="HSN (711311)" value={cHsn} onChange={(e) => setCHsn(e.target.value)} className="admin-input" style={{ width: 120 }} />
          <input type="number" min={0} max={90} required value={cReturnDays} onChange={(e) => setCReturnDays(e.target.value)} className="admin-input" style={{ width: 110 }} />
          <span style={{ fontSize: 12, alignSelf: "center", color: "var(--admin-ink-subtle)" }}>days <InfoTip text="0 days disables returns for this category." /></span>
          <button type="submit" className="admin-btn-primary">Add Category</button>
        </form>
        <DataTable
          headers={["Name", "Slug", "HSN", "Return Window", "Returnable", "Active"]}
          rows={cats.map((c) => [
            <strong key="n">{c.name}</strong>,
            c.slug,
            c.defaultHsnCode,
            `${c.returnWindowDays} days`,
            <button key="r" type="button" className="admin-btn-outline" style={{ height: 28 }} onClick={() => void toggleCategory(c, "isReturnable")}>
              {c.isReturnable ? "Yes" : "No"}
            </button>,
            <button key="a" type="button" className="admin-btn-outline" style={{ height: 28 }} onClick={() => void toggleCategory(c, "isActive")}>
              {c.isActive ? "Active" : "Hidden"}
            </button>,
          ])}
        />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Collections ({cols.length})</h2>
        <form onSubmit={(e) => void createCollection(e)} className="admin-card" style={{ padding: 16, display: "flex", flexWrap: "wrap", gap: 10 }}>
          <input required placeholder="Collection Title" value={colTitle} onChange={(e) => setColTitle(e.target.value)} className="admin-input" />
          <input required placeholder="slug-kebab" value={colSlug} onChange={(e) => setColSlug(e.target.value)} className="admin-input" />
          <input placeholder="Short description" value={colDesc} onChange={(e) => setColDesc(e.target.value)} className="admin-input" style={{ flex: "1 1 200px" }} />
          <button type="submit" className="admin-btn-primary">Add Collection</button>
        </form>
        <DataTable
          headers={["Title", "Slug", "Description", "Active"]}
          rows={cols.map((col) => [
            <strong key="t">{col.title}</strong>,
            col.slug,
            col.description ?? "—",
            <button key="a" type="button" className="admin-btn-outline" style={{ height: 28 }} onClick={() => void toggleCollection(col)}>
              {col.isActive ? "Active" : "Hidden"}
            </button>,
          ])}
        />
      </section>
    </div>
  );
}
