"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import { ImageInput } from "../../../components/ui/image-input";
import { InfoBar } from "../../../components/ui/info-bar";
import { formatWeightMg } from "../../../lib/config/api";

interface PieceRow {
  id: string;
  barcode_tag: string;
  product_title: string;
  sku_code: string;
  store_name: string;
  purity: string;
  gross_weight_mg: number;
  less_weight_mg: number;
  net_weight_mg: number;
  status: string;
  huid_code: string | null;
  bis_assay_centre_name: string | null;
  bis_licence_no: string | null;
}

interface VariantOpt {
  id: string;
  product_id: string;
  sku_code: string;
  product_title: string;
  purity: "925" | "990" | "999";
}

interface StoreOpt {
  id: string;
  name: string;
}

export default function AdminHallmarkRecordsPage() {
  const [pieces, setPieces] = useState<PieceRow[]>([]);
  const [variants, setVariants] = useState<VariantOpt[]>([]);
  const [stores, setStores] = useState<StoreOpt[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Register piece
  const [barcodeTag, setBarcodeTag] = useState("");
  const [variantId, setVariantId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [grossG, setGrossG] = useState("10.0");
  const [lessG, setLessG] = useState("0.0");

  // Attach HUID
  const [pieceId, setPieceId] = useState("");
  const [huidCode, setHuidCode] = useState("");
  const [assayCentre, setAssayCentre] = useState("BIS Bengaluru Assay Centre");
  const [licenceNo, setLicenceNo] = useState("CM/L-9250001");
  const [certKey, setCertKey] = useState("");

  async function load() {
    const res = await fetch("/admin/api/admin/inventory/overview", { cache: "no-store" });
    const b = (await res.json()) as { pieces?: PieceRow[]; variants?: VariantOpt[]; stores?: StoreOpt[]; error?: { message?: string } };
    if (!res.ok) { setErr(b.error?.message ?? "Failed to load hallmark records."); return; }
    setPieces(b.pieces ?? []);
    setVariants(b.variants ?? []);
    setStores(b.stores ?? []);
    if (b.variants?.[0] && !variantId) setVariantId(b.variants[0].id);
    if (b.stores?.[0] && !storeId) setStoreId(b.stores[0].id);
    if (b.pieces?.[0] && !pieceId) setPieceId(b.pieces[0].id);
  }

  useEffect(() => {
    void load();
  }, []);

  async function registerPiece(e: React.FormEvent) {
    e.preventDefault();
    setMsg(""); setErr("");
    const v = variants.find((x) => x.id === variantId);
    if (!v) return;
    const grossMg = Math.round(Number(grossG) * 1000);
    const lessMg = Math.round(Number(lessG) * 1000);
    const res = await fetch("/admin/api/admin/inventory/pieces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        barcodeTag: barcodeTag.trim().toUpperCase(),
        productId: v.product_id,
        variantId: v.id,
        storeId,
        purity: v.purity,
        weight: { grossMg, lessMg, netMg: grossMg - lessMg },
        supplierCostPaise: 0,
      }),
    });
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(b.error?.message ?? "Failed to register piece."); return; }
    setMsg(`Tagged piece ${barcodeTag.toUpperCase()} registered.`);
    setBarcodeTag("");
    await load();
  }

  async function attachHallmark(e: React.FormEvent) {
    e.preventDefault();
    if (!pieceId) return;
    setMsg(""); setErr("");
    const p = pieces.find((x) => x.id === pieceId);
    const res = await fetch(`/admin/api/admin/inventory/pieces/${encodeURIComponent(pieceId)}/hallmark`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        huidCode: huidCode.trim().toUpperCase(),
        bisAssayCentreName: assayCentre.trim(),
        bisLicenceNo: licenceNo.trim(),
        certifiedPurity: p?.purity ?? "925",
        hallmarkedAtIso: new Date().toISOString(),
        certificateR2Key: certKey.trim() || null,
      }),
    });
    const b = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) { setErr(b.error?.message ?? "Failed to attach HUID hallmark."); return; }
    setMsg(`BIS HUID ${huidCode.toUpperCase()} linked.`);
    setHuidCode("");
    setCertKey("");
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>BIS Hallmarks &amp; Tagged Pieces</h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Track individual barcoded silver items with Gross/Less/Net weights and 6-character BIS HUID certificates.
        </p>
      </div>

      <InfoBar
        title="Piece-Level Traceability (Jewellery Standard)"
        description="High-value silver pieces and bridal sets are tracked individually by barcode tag—not just bulk quantity. Each piece stores exact gross weight, stone/less deduction, net silver weight, and its official BIS HUID hallmark certificate."
        affects={["POS Barcode Lookup", "Purity Certificates", "Return Weight Check"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      <form onSubmit={(e) => void registerPiece(e)} className="admin-card" style={{ padding: 20, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        <input required placeholder="Barcode Tag (e.g. TAG-925-002)" value={barcodeTag} onChange={(e) => setBarcodeTag(e.target.value)} className="admin-input" />
        <select value={variantId} onChange={(e) => setVariantId(e.target.value)} className="admin-input">
          {variants.map((v) => <option key={v.id} value={v.id}>{v.product_title} ({v.sku_code})</option>)}
        </select>
        <select value={storeId} onChange={(e) => setStoreId(e.target.value)} className="admin-input">
          {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input type="number" step="0.01" required placeholder="Gross Wt (g)" value={grossG} onChange={(e) => setGrossG(e.target.value)} className="admin-input" />
        <input type="number" step="0.01" required placeholder="Less Wt (g)" value={lessG} onChange={(e) => setLessG(e.target.value)} className="admin-input" />
        <button type="submit" className="admin-btn-primary">Register Piece</button>
      </form>

      <form onSubmit={(e) => void attachHallmark(e)} className="admin-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
          <select value={pieceId} onChange={(e) => setPieceId(e.target.value)} className="admin-input">
            {pieces.map((p) => <option key={p.id} value={p.id}>{p.barcode_tag} — {p.product_title}</option>)}
          </select>
          <input required placeholder="6-char HUID (e.g. AB12CD)" value={huidCode} onChange={(e) => setHuidCode(e.target.value)} className="admin-input" />
          <input required placeholder="Assay Centre Name" value={assayCentre} onChange={(e) => setAssayCentre(e.target.value)} className="admin-input" />
          <input required placeholder="BIS Licence No." value={licenceNo} onChange={(e) => setLicenceNo(e.target.value)} className="admin-input" />
          <button type="submit" className="admin-btn-primary">Attach HUID</button>
        </div>
        <ImageInput
          compact
          label="Hallmark Certificate Image (optional — Path or Upload from Device)"
          value={certKey}
          purpose="HALLMARK_CERT"
          placeholder="hallmarks/cert-key.jpg or upload image"
          onChange={setCertKey}
          onUploaded={() =>
            setMsg("Hallmark certificate uploaded to R2. Click 'Attach HUID' to link it.")
          }
        />
      </form>

      <DataTable
        headers={["Barcode Tag", "Product", "Store", "Purity", "Gross / Less / Net", "HUID", "Status"]}
        emptyText="No tagged pieces registered yet."
        rows={pieces.map((p) => [
          <strong key="b">{p.barcode_tag}</strong>,
          p.product_title,
          p.store_name,
          <span key="pu" className="admin-badge">{p.purity}</span>,
          `${formatWeightMg(p.gross_weight_mg)} / ${formatWeightMg(p.less_weight_mg)} / ${formatWeightMg(p.net_weight_mg)}`,
          p.huid_code ? <span key="h" className="admin-badge admin-badge-ok">{p.huid_code}</span> : "Pending",
          p.status,
        ])}
      />
    </div>
  );
}
