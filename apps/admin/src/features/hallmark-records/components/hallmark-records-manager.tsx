"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ImageInput } from "../../../components/ui/image-input";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";
import { formatWeightMg } from "../../../lib/config/api";
import type {
  HallmarkInventoryOverviewResponse,
  HallmarkPolicyInfo,
  HallmarkStoreOption,
  PieceStatsSummary,
  TaggedPieceRow,
  TaggedPieceVariantOption,
} from "../types";

const POLL_INTERVAL_MS = 15_000;

function formatIstTime(ms: number | null): string {
  if (ms === null) return "—";
  return new Date(ms).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function statusBadgeClass(status: TaggedPieceRow["status"]): string {
  if (status === "available") return "admin-badge admin-badge-ok";
  if (status === "reserved" || status === "returned_quarantine") {
    return "admin-badge admin-badge-warn";
  }
  if (status === "written_off") return "admin-badge admin-badge-danger";
  return "admin-badge";
}

function formatPolicyLabel(policy: HallmarkPolicyInfo): string {
  if (policy.policy === "OPTIONAL") return "BIS Policy: Optional";
  if (policy.policy === "MANDATORY_ALL_925") {
    return "BIS Policy: Mandatory for all 925 silver";
  }
  return `BIS Policy: Mandatory ≥ ${(policy.mandatoryWeightMg / 1000).toFixed(1)} g`;
}

export function HallmarkRecordsManager() {
  const [pieces, setPieces] = useState<TaggedPieceRow[]>([]);
  const [variants, setVariants] = useState<TaggedPieceVariantOption[]>([]);
  const [stores, setStores] = useState<HallmarkStoreOption[]>([]);
  const [hallmarkPolicy, setHallmarkPolicy] = useState<HallmarkPolicyInfo>({
    policy: "MANDATORY_ABOVE_WEIGHT_MG",
    mandatoryWeightMg: 2000,
  });
  const [pieceStats, setPieceStats] = useState<PieceStatsSummary | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastSyncMs, setLastSyncMs] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Register Piece state
  const [barcodeTag, setBarcodeTag] = useState("");
  const [variantId, setVariantId] = useState("");
  const [storeId, setStoreId] = useState("");
  const [grossG, setGrossG] = useState("10.0");
  const [lessG, setLessG] = useState("0.0");
  const [warehouseBin, setWarehouseBin] = useState("");
  const [supplierCostRupees, setSupplierCostRupees] = useState("0");
  const [optionalAttachHallmark, setOptionalAttachHallmark] = useState(false);
  const [regHuid, setRegHuid] = useState("");
  const [regAssayCentre, setRegAssayCentre] = useState("BIS Bengaluru Assay Centre");
  const [regLicenceNo, setRegLicenceNo] = useState("CM/L-9250001");
  const [regCertKey, setRegCertKey] = useState("");
  const [registering, setRegistering] = useState(false);

  // Attach HUID state
  const attachSectionRef = useRef<HTMLFormElement>(null);
  const [attachPieceId, setAttachPieceId] = useState("");
  const [huidCode, setHuidCode] = useState("");
  const [assayCentre, setAssayCentre] = useState("BIS Bengaluru Assay Centre");
  const [licenceNo, setLicenceNo] = useState("CM/L-9250001");
  const [certKey, setCertKey] = useState("");
  const [attaching, setAttaching] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [storeFilter, setStoreFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | TaggedPieceRow["status"]>("");
  const [hallmarkFilter, setHallmarkFilter] = useState<"ALL" | "HALLMARKED" | "PENDING">("ALL");

  // Inline piece manage state
  const [managingPieceId, setManagingPieceId] = useState<string | null>(null);
  const [editStoreId, setEditStoreId] = useState("");
  const [editBinCode, setEditBinCode] = useState("");
  const [savingPiece, setSavingPiece] = useState(false);

  const managingRef = useRef<string | null>(null);
  managingRef.current = managingPieceId;

  const taggedVariants = useMemo(
    () => variants.filter((v) => v.inventory_mode === "TAGGED_PIECE"),
    [variants]
  );

  const activeStores = useMemo(
    () => stores.filter((s) => s.is_active === 1),
    [stores]
  );

  const pendingPieces = useMemo(
    () => pieces.filter((p) => !p.huid_code),
    [pieces]
  );

  const fetchOverview = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setRefreshing(true);
    }
    try {
      const res = await fetch("/admin/api/admin/inventory/overview", {
        cache: "no-store",
      });
      const b = (await res.json().catch(() => ({}))) as Partial<HallmarkInventoryOverviewResponse> & {
        error?: { message?: string };
      };
      if (!res.ok) {
        if (!opts?.silent) {
          setErrorMsg(b.error?.message ?? "Failed to load hallmark records.");
        }
        return false;
      }

      const nextPieces = b.pieces ?? [];
      const nextVariants = b.variants ?? [];
      const nextStores = b.stores ?? [];

      if (!opts?.silent || managingRef.current === null) {
        setPieces(nextPieces);
      }
      setVariants(nextVariants);
      setStores(nextStores);
      if (b.hallmarkPolicy) setHallmarkPolicy(b.hallmarkPolicy);
      if (b.pieceStats) setPieceStats(b.pieceStats);

      const onlyTagged = nextVariants.filter((v) => v.inventory_mode === "TAGGED_PIECE");
      setVariantId((cur) =>
        cur && onlyTagged.some((v) => v.id === cur) ? cur : (onlyTagged[0]?.id ?? "")
      );

      const onlyActiveStores = nextStores.filter((s) => s.is_active === 1);
      setStoreId((cur) =>
        cur && onlyActiveStores.some((s) => s.id === cur)
          ? cur
          : (onlyActiveStores[0]?.id ?? nextStores[0]?.id ?? "")
      );

      const nextPending = nextPieces.filter((p) => !p.huid_code);
      setAttachPieceId((cur) =>
        cur && nextPending.some((p) => p.id === cur)
          ? cur
          : (nextPending[0]?.id ?? "")
      );

      setLastSyncMs(Date.now());
      return true;
    } catch {
      if (!opts?.silent) {
        setErrorMsg("Network error while syncing hallmark records.");
      }
      return false;
    } finally {
      setLoading(false);
      if (!opts?.silent) {
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (!autoRefresh) {
      return undefined;
    }
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && managingRef.current === null) {
        void fetchOverview({ silent: true });
      }
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === "visible" && managingRef.current === null) {
        void fetchOverview({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoRefresh, fetchOverview]);

  const selectedVariant = useMemo(
    () => taggedVariants.find((v) => v.id === variantId) ?? null,
    [taggedVariants, variantId]
  );

  const grossMg = Math.round((Number(grossG) || 0) * 1000);
  const lessMg = Math.round((Number(lessG) || 0) * 1000);
  const netMg = grossMg - lessMg;
  const weightValid = Number.isFinite(grossMg) && grossMg > 0 && lessMg >= 0 && netMg > 0;

  const isHallmarkMandatory = useMemo(() => {
    if (!selectedVariant) return false;
    if (hallmarkPolicy.policy === "MANDATORY_ALL_925") {
      return selectedVariant.purity === "925";
    }
    if (hallmarkPolicy.policy === "MANDATORY_ABOVE_WEIGHT_MG") {
      return weightValid && netMg >= hallmarkPolicy.mandatoryWeightMg;
    }
    return false;
  }, [hallmarkPolicy, netMg, selectedVariant, weightValid]);

  const includeHallmarkOnRegister = isHallmarkMandatory || optionalAttachHallmark;

  const filteredPieces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pieces.filter((p) => {
      if (storeFilter && p.store_id !== storeFilter) return false;
      if (statusFilter && p.status !== statusFilter) return false;
      if (hallmarkFilter === "HALLMARKED" && !p.huid_code) return false;
      if (hallmarkFilter === "PENDING" && p.huid_code) return false;
      if (q) {
        const hay = `${p.barcode_tag} ${p.product_title} ${p.sku_code} ${p.huid_code ?? ""} ${p.warehouse_bin_code ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pieces, storeFilter, statusFilter, hallmarkFilter, searchQuery]);

  async function handleRegisterPiece(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");

    if (!selectedVariant) {
      setErrorMsg("Select a TAGGED_PIECE variant first.");
      return;
    }
    if (!weightValid) {
      setErrorMsg("Enter valid weights: Gross Wt must be > 0 and Less Wt must be less than Gross Wt.");
      return;
    }
    const cleanTag = barcodeTag.trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,64}$/.test(cleanTag)) {
      setErrorMsg("Barcode tag must be 4–64 uppercase letters, digits, or hyphens.");
      return;
    }
    const costPaise = Math.max(0, Math.round((Number(supplierCostRupees) || 0) * 100));

    const payload: Record<string, unknown> = {
      barcodeTag: cleanTag,
      variantId: selectedVariant.id,
      storeId,
      purity: selectedVariant.purity,
      weight: { grossMg, lessMg, netMg },
      supplierCostPaise: costPaise,
      warehouseBinCode: warehouseBin.trim() || null,
    };

    if (includeHallmarkOnRegister) {
      const cleanHuid = regHuid.trim().toUpperCase();
      if (!/^[A-Z0-9]{6,16}$/.test(cleanHuid)) {
        setErrorMsg("BIS HUID must be 6–16 alphanumeric characters (e.g. AB12CD).");
        return;
      }
      payload.hallmark = {
        huidCode: cleanHuid,
        bisAssayCentreName: regAssayCentre.trim(),
        bisLicenceNo: regLicenceNo.trim(),
        certifiedPurity: selectedVariant.purity,
        certificateR2Key: regCertKey.trim() || null,
        hallmarkedAt: new Date().toISOString(),
      };
    }

    setRegistering(true);
    try {
      const res = await fetch("/admin/api/admin/inventory/pieces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const b = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(b.error?.message ?? "Failed to register tagged piece.");
        return;
      }
      setStatusMsg(
        `Tagged piece ${cleanTag} registered${includeHallmarkOnRegister ? ` with BIS HUID ${regHuid.trim().toUpperCase()}` : ""}.`
      );
      setBarcodeTag("");
      setWarehouseBin("");
      setSupplierCostRupees("0");
      setRegHuid("");
      setRegCertKey("");
      setOptionalAttachHallmark(false);
      await fetchOverview({ silent: true });
    } catch {
      setErrorMsg("Network error while registering piece.");
    } finally {
      setRegistering(false);
    }
  }

  async function handleAttachHallmark(e: React.FormEvent) {
    e.preventDefault();
    if (!attachPieceId) {
      setErrorMsg("Select a pending tagged piece first.");
      return;
    }
    setStatusMsg("");
    setErrorMsg("");

    const cleanHuid = huidCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6,16}$/.test(cleanHuid)) {
      setErrorMsg("BIS HUID must be 6–16 alphanumeric characters.");
      return;
    }
    const piece = pieces.find((x) => x.id === attachPieceId);

    setAttaching(true);
    try {
      const res = await fetch(
        `/admin/api/admin/inventory/pieces/${encodeURIComponent(attachPieceId)}/hallmark`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            huidCode: cleanHuid,
            bisAssayCentreName: assayCentre.trim(),
            bisLicenceNo: licenceNo.trim(),
            certifiedPurity: piece?.purity ?? "925",
            hallmarkedAt: new Date().toISOString(),
            certificateR2Key: certKey.trim() || null,
          }),
        }
      );
      const b = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(b.error?.message ?? "Failed to attach BIS HUID hallmark.");
        return;
      }
      setStatusMsg(`BIS HUID ${cleanHuid} attached to ${piece?.barcode_tag ?? attachPieceId}.`);
      setHuidCode("");
      setCertKey("");
      await fetchOverview({ silent: true });
    } catch {
      setErrorMsg("Network error while attaching BIS HUID hallmark.");
    } finally {
      setAttaching(false);
    }
  }

  function startManage(piece: TaggedPieceRow) {
    setManagingPieceId(piece.id);
    setEditStoreId(piece.store_id);
    setEditBinCode(piece.warehouse_bin_code ?? "");
    setStatusMsg("");
    setErrorMsg("");
  }

  async function savePieceUpdate(
    piece: TaggedPieceRow,
    overrideStatus?: "available" | "written_off"
  ) {
    if (overrideStatus === "written_off") {
      if (
        !window.confirm(
          `Write off ${piece.barcode_tag}? This removes it from active sellable inventory permanently.`
        )
      ) {
        return;
      }
    }
    setSavingPiece(true);
    setStatusMsg("");
    setErrorMsg("");
    try {
      const body: Record<string, unknown> = {
        warehouseBinCode: editBinCode.trim() || null,
      };
      if (piece.status === "available" && editStoreId !== piece.store_id && !overrideStatus) {
        body.storeId = editStoreId;
      }
      if (overrideStatus) {
        body.status = overrideStatus;
      }
      const res = await fetch(
        `/admin/api/admin/inventory/pieces/${encodeURIComponent(piece.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      const b = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setErrorMsg(b.error?.message ?? "Failed to update tagged piece.");
        return;
      }
      setStatusMsg(`Updated tagged piece ${piece.barcode_tag}.`);
      setManagingPieceId(null);
      await fetchOverview({ silent: true });
    } catch {
      setErrorMsg("Network error while updating tagged piece.");
    } finally {
      setSavingPiece(false);
    }
  }

  function jumpToAttach(pieceId: string) {
    setAttachPieceId(pieceId);
    attachSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const stats: PieceStatsSummary = pieceStats ?? {
    total: pieces.length,
    available: pieces.filter((p) => p.status === "available").length,
    reserved: pieces.filter((p) => p.status === "reserved").length,
    sold: pieces.filter((p) => p.status === "sold").length,
    quarantine: pieces.filter((p) => p.status === "returned_quarantine").length,
    writtenOff: pieces.filter((p) => p.status === "written_off").length,
    hallmarked: pieces.filter((p) => Boolean(p.huid_code)).length,
    pendingHallmark: pendingPieces.length,
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>
              BIS Hallmarks &amp; Tagged Pieces
            </h1>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "3px 9px",
                borderRadius: 999,
                fontSize: 10.5,
                fontWeight: 600,
                letterSpacing: "0.06em",
                background: autoRefresh
                  ? "var(--admin-success-bg)"
                  : "var(--admin-surface-muted)",
                color: autoRefresh
                  ? "var(--admin-success-ink)"
                  : "var(--admin-ink-subtle)",
                border: `1px solid ${
                  autoRefresh
                    ? "var(--admin-success-border)"
                    : "var(--admin-border)"
                }`,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: autoRefresh ? "#10b981" : "#a1a1aa",
                  display: "inline-block",
                }}
              />
              {autoRefresh ? "LIVE" : "PAUSED"}
            </span>
          </div>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Track individual barcoded silver items with Gross/Less/Net weights and 6-character BIS HUID certificates.
            {lastSyncMs !== null ? ` · Last synced ${formatIstTime(lastSyncMs)} IST` : ""}
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="admin-btn-outline"
            style={{ height: 34 }}
            onClick={() => setAutoRefresh((v) => !v)}
          >
            Auto-refresh: {autoRefresh ? "ON (15s)" : "OFF"}
          </button>
          <button
            type="button"
            className="admin-btn-outline"
            style={{ height: 34 }}
            disabled={refreshing}
            onClick={() => void fetchOverview()}
          >
            {refreshing ? "Syncing..." : "Refresh Now"}
          </button>
        </div>
      </div>

      <InfoBar
        title="Piece-Level Traceability (Jewellery Standard)"
        description="High-value silver pieces and bridal sets are tracked individually by barcode tag—not just bulk quantity. Each piece stores exact gross weight, stone/less deduction, net silver weight, and its official BIS HUID hallmark certificate."
        affects={["POS Barcode Lookup", "Purity Certificates", "Return Weight Check"]}
      />

      {/* Live Summary Pills */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span className="admin-badge">Total: {stats.total}</span>
        <span className="admin-badge admin-badge-ok">Available: {stats.available}</span>
        <span className="admin-badge admin-badge-ok">Hallmarked: {stats.hallmarked}</span>
        <span
          className={
            stats.pendingHallmark > 0 ? "admin-badge admin-badge-warn" : "admin-badge"
          }
        >
          Pending HUID: {stats.pendingHallmark}
        </span>
        <span className="admin-badge">Sold: {stats.sold}</span>
        <span className="admin-badge">Quarantine: {stats.quarantine}</span>
        <span className="admin-badge admin-badge-warn">
          {formatPolicyLabel(hallmarkPolicy)}
        </span>
      </div>

      {statusMsg ? (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            background: "var(--admin-success-bg)",
            border: "1px solid var(--admin-success-border)",
            color: "var(--admin-success-ink)",
            fontSize: 12.5,
            fontWeight: 500,
          }}
        >
          {statusMsg}
        </div>
      ) : null}
      {errorMsg ? (
        <div
          role="alert"
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            background: "var(--admin-danger-bg)",
            border: "1px solid var(--admin-danger-border)",
            color: "var(--admin-danger-ink)",
            fontSize: 12.5,
            fontWeight: 500,
          }}
        >
          {errorMsg}
        </div>
      ) : null}

      {/* Register Tagged Piece Form */}
      <form
        onSubmit={(e) => void handleRegisterPiece(e)}
        className="admin-card"
        style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Register Tagged Piece</h2>
          <span className="admin-tabular" style={{ fontSize: 12, color: weightValid ? "var(--admin-ink-subtle)" : "var(--admin-danger-ink)" }}>
            Net silver weight: <strong>{weightValid ? `${(netMg / 1000).toFixed(2)} g` : "Invalid"}</strong>
          </span>
        </div>

        {taggedVariants.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-warn-ink)" }}>
            No <code>TAGGED_PIECE</code> variants exist yet. Create or configure a product with inventory mode <strong>TAGGED_PIECE</strong> in{" "}
            <Link href="/products" style={{ textDecoration: "underline" }}>
              Products &amp; Media
            </Link>{" "}
            first.
          </p>
        ) : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Barcode Tag</span>
                <input
                  required
                  placeholder="TAG-925-000201"
                  value={barcodeTag}
                  onChange={(e) => setBarcodeTag(e.target.value)}
                  className="admin-input"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Tagged Variant</span>
                <select
                  value={variantId}
                  onChange={(e) => setVariantId(e.target.value)}
                  className="admin-input"
                >
                  {taggedVariants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.product_title} ({v.sku_code} · {v.purity})
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Store / Vault</span>
                <select
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value)}
                  className="admin-input"
                >
                  {activeStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Gross Wt (g)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={grossG}
                  onChange={(e) => setGrossG(e.target.value)}
                  className="admin-input"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Less Wt (g) <InfoTip text="Non-silver stone/thread deduction." /></span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={lessG}
                  onChange={(e) => setLessG(e.target.value)}
                  className="admin-input"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Bin Code (optional)</span>
                <input
                  placeholder="VAULT-A1"
                  value={warehouseBin}
                  onChange={(e) => setWarehouseBin(e.target.value)}
                  className="admin-input"
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span>Supplier Cost (₹)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={supplierCostRupees}
                  onChange={(e) => setSupplierCostRupees(e.target.value)}
                  className="admin-input"
                />
              </label>
            </div>

            {isHallmarkMandatory ? (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid var(--admin-warn-border)",
                  background: "var(--admin-warn-bg)",
                  color: "var(--admin-warn-ink)",
                  fontSize: 12,
                  fontWeight: 500,
                }}
              >
                BIS Hallmark HUID is mandatory for this piece under your active policy ({formatPolicyLabel(hallmarkPolicy)}). Fill in the hallmark details below.
              </div>
            ) : (
              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
                <input
                  type="checkbox"
                  checked={optionalAttachHallmark}
                  onChange={(e) => setOptionalAttachHallmark(e.target.checked)}
                />
                Attach BIS HUID during registration
              </label>
            )}

            {includeHallmarkOnRegister ? (
              <div
                style={{
                  padding: 14,
                  borderRadius: 8,
                  border: "1px solid var(--admin-border)",
                  background: "var(--admin-bg)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 10 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                    <span>6-char BIS HUID</span>
                    <input
                      required
                      placeholder="AB12CD"
                      value={regHuid}
                      onChange={(e) => setRegHuid(e.target.value)}
                      className="admin-input"
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                    <span>Assay Centre Name</span>
                    <input
                      required
                      value={regAssayCentre}
                      onChange={(e) => setRegAssayCentre(e.target.value)}
                      className="admin-input"
                    />
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                    <span>BIS Licence No.</span>
                    <input
                      required
                      value={regLicenceNo}
                      onChange={(e) => setRegLicenceNo(e.target.value)}
                      className="admin-input"
                    />
                  </label>
                </div>
                <ImageInput
                  compact
                  label="Hallmark Certificate Image (optional — Upload to private R2)"
                  value={regCertKey}
                  purpose="HALLMARK_CERT"
                  placeholder="hallmarks/cert-key.jpg or upload image"
                  onChange={setRegCertKey}
                  onUploaded={() =>
                    setStatusMsg("Certificate uploaded to R2. Click 'Register Piece' to save.")
                  }
                />
              </div>
            ) : null}

            <div>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={registering || !weightValid}
              >
                {registering ? "Registering..." : "Register Piece"}
              </button>
            </div>
          </>
        )}
      </form>

      {/* Attach HUID Form (Pending Pieces) */}
      <form
        ref={attachSectionRef}
        onSubmit={(e) => void handleAttachHallmark(e)}
        className="admin-card"
        style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Attach BIS HUID to Existing Piece</h2>
          <span className={pendingPieces.length > 0 ? "admin-badge admin-badge-warn" : "admin-badge admin-badge-ok"}>
            {pendingPieces.length > 0
              ? `${pendingPieces.length} pending HUID`
              : "All pieces hallmarked"}
          </span>
        </div>

        {pendingPieces.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Every registered piece already has a BIS HUID hallmark certificate attached.
          </p>
        ) : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
              <select
                value={attachPieceId}
                onChange={(e) => setAttachPieceId(e.target.value)}
                className="admin-input"
              >
                {pendingPieces.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.barcode_tag} — {p.product_title} ({p.status})
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="6-char HUID (e.g. AB12CD)"
                value={huidCode}
                onChange={(e) => setHuidCode(e.target.value)}
                className="admin-input"
              />
              <input
                required
                placeholder="Assay Centre Name"
                value={assayCentre}
                onChange={(e) => setAssayCentre(e.target.value)}
                className="admin-input"
              />
              <input
                required
                placeholder="BIS Licence No."
                value={licenceNo}
                onChange={(e) => setLicenceNo(e.target.value)}
                className="admin-input"
              />
              <button type="submit" className="admin-btn-primary" disabled={attaching}>
                {attaching ? "Attaching..." : "Attach HUID"}
              </button>
            </div>
            <ImageInput
              compact
              label="Hallmark Certificate Image (optional — Path or Upload from Device)"
              value={certKey}
              purpose="HALLMARK_CERT"
              placeholder="hallmarks/cert-key.jpg or upload image"
              onChange={setCertKey}
              onUploaded={() =>
                setStatusMsg("Hallmark certificate uploaded to R2. Click 'Attach HUID' to link it.")
              }
            />
          </>
        )}
      </form>

      {/* Filter Bar */}
      <div
        className="admin-card"
        style={{
          padding: 14,
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <input
          className="admin-input"
          style={{ height: 34, minWidth: 210, flex: "1 1 210px" }}
          placeholder="Search barcode, product, HUID, or bin..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <select
          className="admin-input"
          style={{ height: 34 }}
          value={storeFilter}
          onChange={(e) => setStoreFilter(e.target.value)}
        >
          <option value="">All Stores</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          className="admin-input"
          style={{ height: 34 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "" | TaggedPieceRow["status"])}
        >
          <option value="">All Status</option>
          <option value="available">available</option>
          <option value="reserved">reserved</option>
          <option value="sold">sold</option>
          <option value="returned_quarantine">returned_quarantine</option>
          <option value="written_off">written_off</option>
        </select>
        <select
          className="admin-input"
          style={{ height: 34 }}
          value={hallmarkFilter}
          onChange={(e) => setHallmarkFilter(e.target.value as "ALL" | "HALLMARKED" | "PENDING")}
        >
          <option value="ALL">All Hallmark States</option>
          <option value="HALLMARKED">Hallmarked</option>
          <option value="PENDING">Pending HUID</option>
        </select>
      </div>

      {/* Tagged Pieces Table */}
      {loading && pieces.length === 0 ? (
        <div className="admin-card" style={{ padding: 28, textAlign: "center", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Loading tagged silver pieces…
        </div>
      ) : filteredPieces.length === 0 ? (
        <div className="admin-card" style={{ padding: 28, textAlign: "center", fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          No tagged pieces match the current filters.
        </div>
      ) : (
        <div className="admin-card" style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr
                style={{
                  background: "var(--admin-surface-muted)",
                  borderBottom: "1px solid var(--admin-border)",
                }}
              >
                {[
                  "Barcode Tag",
                  "Product & SKU",
                  "Store",
                  "Purity",
                  "Gross / Less / Net",
                  "BIS HUID & Assay",
                  "Status",
                  "Actions",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      textAlign: "left",
                      padding: "11px 14px",
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: "0.05em",
                      textTransform: "uppercase",
                      color: "var(--admin-ink-muted)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredPieces.map((p, idx) => {
                const isManaging = managingPieceId === p.id;
                const canManage = p.status !== "sold" && p.status !== "reserved";
                return (
                  <Fragment key={p.id}>
                    <tr
                      style={{
                        borderBottom:
                          !isManaging && idx === filteredPieces.length - 1
                            ? "none"
                            : "1px solid var(--admin-border)",
                        background: isManaging ? "var(--admin-surface-muted)" : "transparent",
                      }}
                    >
                      <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                        <strong>{p.barcode_tag}</strong>
                        {p.warehouse_bin_code ? (
                          <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>
                            Bin: {p.warehouse_bin_code}
                          </div>
                        ) : null}
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        <div>{p.product_title}</div>
                        <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>
                          {p.sku_code}
                        </div>
                      </td>
                      <td style={{ padding: "12px 14px" }}>{p.store_name}</td>
                      <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                        <span className="admin-badge">{p.purity}</span>
                      </td>
                      <td className="admin-tabular" style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                        {formatWeightMg(p.gross_weight_mg)} / {formatWeightMg(p.less_weight_mg)} /{" "}
                        <strong>{formatWeightMg(p.net_weight_mg)}</strong>
                      </td>
                      <td style={{ padding: "12px 14px" }}>
                        {p.huid_code ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <span className="admin-badge admin-badge-ok">{p.huid_code}</span>
                              {p.certificate_r2_key ? (
                                <a
                                  href={`/admin/api/admin/inventory/pieces/${encodeURIComponent(p.id)}/hallmark/certificate`}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ fontSize: 11, textDecoration: "underline" }}
                                >
                                  View Cert
                                </a>
                              ) : null}
                            </div>
                            {p.bis_assay_centre_name || p.bis_licence_no ? (
                              <div style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>
                                {[p.bis_assay_centre_name, p.bis_licence_no].filter(Boolean).join(" · ")}
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <span className="admin-badge admin-badge-warn">Pending</span>
                        )}
                      </td>
                      <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                        <span className={statusBadgeClass(p.status)}>{p.status}</span>
                      </td>
                      <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {!p.huid_code ? (
                            <button
                              type="button"
                              className="admin-btn-outline"
                              style={{ height: 26, padding: "0 9px", fontSize: 11 }}
                              onClick={() => jumpToAttach(p.id)}
                            >
                              Attach HUID
                            </button>
                          ) : null}
                          {canManage ? (
                            <button
                              type="button"
                              className="admin-btn-outline"
                              style={{ height: 26, padding: "0 9px", fontSize: 11 }}
                              onClick={() =>
                                isManaging ? setManagingPieceId(null) : startManage(p)
                              }
                            >
                              {isManaging ? "Cancel" : "Manage"}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                    {isManaging ? (
                      <tr
                        style={{
                          borderBottom:
                            idx === filteredPieces.length - 1
                              ? "none"
                              : "1px solid var(--admin-border)",
                          background: "var(--admin-bg)",
                        }}
                      >
                        <td colSpan={8} style={{ padding: "14px 18px" }}>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
                            {p.status === "available" ? (
                              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                                <span>Transfer to Store</span>
                                <select
                                  className="admin-input"
                                  value={editStoreId}
                                  onChange={(e) => setEditStoreId(e.target.value)}
                                >
                                  {activeStores.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.name} ({s.code})
                                    </option>
                                  ))}
                                </select>
                              </label>
                            ) : null}
                            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                              <span>Warehouse Bin Code</span>
                              <input
                                className="admin-input"
                                placeholder="VAULT-A1"
                                value={editBinCode}
                                onChange={(e) => setEditBinCode(e.target.value)}
                              />
                            </label>
                            <button
                              type="button"
                              className="admin-btn-primary"
                              disabled={savingPiece}
                              onClick={() => void savePieceUpdate(p)}
                            >
                              {savingPiece ? "Saving..." : "Save Changes"}
                            </button>
                            {p.status === "returned_quarantine" ? (
                              <button
                                type="button"
                                className="admin-btn-outline"
                                style={{ height: 38 }}
                                disabled={savingPiece}
                                onClick={() => void savePieceUpdate(p, "available")}
                              >
                                Release to Available
                              </button>
                            ) : null}
                            {p.status === "available" || p.status === "returned_quarantine" ? (
                              <button
                                type="button"
                                className="admin-btn-outline"
                                style={{
                                  height: 38,
                                  color: "var(--admin-danger-ink)",
                                  borderColor: "var(--admin-danger-border)",
                                }}
                                disabled={savingPiece}
                                onClick={() => void savePieceUpdate(p, "written_off")}
                              >
                                Mark Written Off
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
