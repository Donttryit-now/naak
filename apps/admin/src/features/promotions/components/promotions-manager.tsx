"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-grid/data-table";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";
import { formatInrPaise } from "../../../lib/config/api";
import type {
  AdminPromotionRow,
  PromotionDiscountKind,
  PromotionFilter,
  PromotionVisibility,
} from "../types";

const DISCOUNT_KIND_LABELS: Record<PromotionDiscountKind, string> = {
  MAKING_CHARGE_PERCENT_BPS: "Making Charge % Off",
  PERCENT_BPS: "Order % Off",
  FLAT_PAISE: "Flat ₹ Off",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseEmailList(raw: string): { valid: string[]; invalid: string[] } {
  const parts = raw
    .split(/[\s,;]+/)
    .map((x) => x.trim().toLowerCase())
    .filter((x) => x.length > 0);
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const part of parts) {
    if (EMAIL_RE.test(part)) valid.push(part);
    else invalid.push(part);
  }
  return { valid, invalid };
}

function getRowEmails(row: AdminPromotionRow): string[] {
  if (Array.isArray(row.allowed_emails)) {
    return row.allowed_emails;
  }
  if (row.allowed_emails_json) {
    try {
      const parsed = JSON.parse(row.allowed_emails_json) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((x): x is string => typeof x === "string");
      }
    } catch {
      return [];
    }
  }
  return [];
}

function toDatetimeLocalValue(ms: number | null | undefined): string {
  if (!ms) return "";
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseDatetimeLocalMs(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const ms = new Date(trimmed).getTime();
  return Number.isFinite(ms) ? Math.round(ms) : null;
}

function formatShortDate(ms: number | null | undefined): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getLiveStatus(
  p: AdminPromotionRow,
  nowMs: number
): { label: string; badgeClass: string } {
  if (p.is_active !== 1) {
    return { label: "Paused", badgeClass: "admin-badge" };
  }
  if (p.usage_limit_total !== null && p.usage_count >= p.usage_limit_total) {
    return { label: "Limit Reached", badgeClass: "admin-badge admin-badge-warn" };
  }
  if (p.ends_at_ms !== null && nowMs >= p.ends_at_ms) {
    return { label: "Expired", badgeClass: "admin-badge admin-badge-danger" };
  }
  if (nowMs < p.starts_at_ms) {
    return { label: "Scheduled", badgeClass: "admin-badge admin-badge-warn" };
  }
  return { label: "Active", badgeClass: "admin-badge admin-badge-ok" };
}

interface PromoFormState {
  code: string;
  title: string;
  kind: PromotionDiscountKind;
  valueInput: string;
  minOrderRupees: string;
  maxDiscRupees: string;
  usageLimitTotal: string;
  usageLimitPerCustomer: string;
  startsAt: string;
  endsAt: string;
  visibility: PromotionVisibility;
  allowedEmails: string[];
  emailInput: string;
  isActive: boolean;
}

const EMPTY_FORM: PromoFormState = {
  code: "",
  title: "",
  kind: "MAKING_CHARGE_PERCENT_BPS",
  valueInput: "15",
  minOrderRupees: "1000",
  maxDiscRupees: "",
  usageLimitTotal: "",
  usageLimitPerCustomer: "1",
  startsAt: "",
  endsAt: "",
  visibility: "PUBLIC",
  allowedEmails: [],
  emailInput: "",
  isActive: true,
};

function EmailChipEditor({
  emails,
  emailInput,
  onEmailInputChange,
  onAddEmails,
  onRemoveEmail,
  onError,
}: {
  emails: string[];
  emailInput: string;
  onEmailInputChange: (val: string) => void;
  onAddEmails: (next: string[]) => void;
  onRemoveEmail: (email: string) => void;
  onError: (msg: string) => void;
}) {
  function commitInput() {
    if (!emailInput.trim()) return;
    const { valid, invalid } = parseEmailList(emailInput);
    if (invalid.length > 0) {
      onError(`Invalid email format: ${invalid.join(", ")}`);
      return;
    }
    const existing = new Set(emails);
    const merged = [...emails];
    for (const email of valid) {
      if (!existing.has(email)) {
        existing.add(email);
        merged.push(email);
      }
    }
    onError("");
    onAddEmails(merged);
    onEmailInputChange("");
  }

  return (
    <div
      style={{
        padding: 12,
        borderRadius: 8,
        background: "#fafafa",
        border: "1px solid var(--admin-border)",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Allowed Customer Email IDs (unique · {emails.length})
          <InfoTip text="Only signed-in customers with these exact email addresses will see and be able to redeem this private coupon at checkout." />
        </label>
        <span style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
          Paste one or multiple emails (comma, space, or newline separated)
        </span>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          value={emailInput}
          onChange={(e) => onEmailInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commitInput();
            }
          }}
          placeholder="customer1@example.com, customer2@example.com"
          className="admin-input"
          style={{ flex: "1 1 260px" }}
        />
        <button
          type="button"
          className="admin-btn-outline"
          onClick={commitInput}
          style={{ height: 38, padding: "0 14px", fontSize: 12.5, whiteSpace: "nowrap" }}
        >
          + Add Email
        </button>
      </div>

      {emails.length === 0 ? (
        <p style={{ margin: 0, fontSize: 12, color: "var(--admin-danger-ink)" }}>
          Add at least one customer email ID for a private coupon.
        </p>
      ) : (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {emails.map((email) => (
            <span
              key={email}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 10px",
                borderRadius: 999,
                background: "#0b0c10",
                color: "#fff",
                fontSize: 12,
              }}
            >
              <span>{email}</span>
              <button
                type="button"
                aria-label={`Remove ${email}`}
                onClick={() => onRemoveEmail(email)}
                style={{
                  border: 0,
                  background: "transparent",
                  color: "#d4d4d8",
                  cursor: "pointer",
                  padding: 0,
                  fontSize: 14,
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function PromotionsManager() {
  const [items, setItems] = useState<AdminPromotionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PromotionFilter>("ALL");

  const [createForm, setCreateForm] = useState<PromoFormState>(EMPTY_FORM);
  const [showCreateForm, setShowCreateForm] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<PromoFormState>(EMPTY_FORM);
  const [savingEdit, setSavingEdit] = useState(false);

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/admin/api/admin/promotions", { cache: "no-store" });
      const data = (await res.json()) as {
        items?: AdminPromotionRow[];
        error?: { message?: string };
      };
      if (!res.ok) {
        setErr(data.error?.message ?? "Failed to load promotions.");
        return;
      }
      setItems(data.items ?? []);
      setNowMs(Date.now());
    } catch {
      setErr("Network error while loading promotions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function buildPayloadFromForm(form: PromoFormState, isCreate: boolean): {
    payload?: Record<string, unknown>;
    error?: string;
  } {
    const valNum = Number(form.valueInput);
    if (!Number.isFinite(valNum) || valNum <= 0) {
      return { error: "Discount value must be greater than 0." };
    }
    const discountValue = Math.round(valNum * 100);
    if (form.kind !== "FLAT_PAISE" && discountValue > 10_000) {
      return { error: "Percentage discount cannot exceed 100%." };
    }

    // Flush any pending typed email before submitting
    let finalEmails = [...form.allowedEmails];
    if (form.visibility === "PRIVATE" && form.emailInput.trim()) {
      const { valid, invalid } = parseEmailList(form.emailInput);
      if (invalid.length > 0) {
        return { error: `Invalid email format: ${invalid.join(", ")}` };
      }
      const seen = new Set(finalEmails);
      for (const email of valid) {
        if (!seen.has(email)) {
          seen.add(email);
          finalEmails.push(email);
        }
      }
    }
    if (form.visibility === "PRIVATE" && finalEmails.length === 0) {
      return { error: "Private coupons require at least one customer email ID." };
    }
    if (form.visibility === "PUBLIC") {
      finalEmails = [];
    }

    const startsAtMs = parseDatetimeLocalMs(form.startsAt);
    const endsAtMs = parseDatetimeLocalMs(form.endsAt);
    if (startsAtMs !== null && endsAtMs !== null && endsAtMs <= startsAtMs) {
      return { error: "Expiry date must be after start date." };
    }

    const payload: Record<string, unknown> = {
      title: form.title.trim(),
      discountKind: form.kind,
      discountValue,
      minOrderPaise: Math.max(0, Math.round(Number(form.minOrderRupees || "0") * 100)),
      maxDiscountPaise: form.maxDiscRupees.trim()
        ? Math.round(Number(form.maxDiscRupees) * 100)
        : null,
      usageLimitTotal: form.usageLimitTotal.trim()
        ? Number.parseInt(form.usageLimitTotal, 10)
        : null,
      usageLimitPerCustomer: form.usageLimitPerCustomer.trim()
        ? Number.parseInt(form.usageLimitPerCustomer, 10)
        : null,
      endsAtMs,
      isActive: form.isActive,
      visibility: form.visibility,
      allowedEmails: finalEmails,
    };
    if (startsAtMs !== null) {
      payload.startsAtMs = startsAtMs;
    }
    if (isCreate) {
      const cleanCode = form.code.trim().toUpperCase();
      if (!/^[A-Z0-9_-]{2,40}$/.test(cleanCode)) {
        return { error: "Coupon code must be 2–40 chars (A–Z, 0–9, _ or -)." };
      }
      payload.code = cleanCode;
    }
    return { payload };
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    const { payload, error } = buildPayloadFromForm(createForm, true);
    if (error || !payload) {
      setErr(error ?? "Please check coupon details.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/admin/api/admin/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json()) as { code?: string; error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to create coupon.");
        return;
      }
      setMsg(
        `Coupon ${String(body.code ?? payload.code)} created (${createForm.visibility === "PRIVATE" ? "Private — selected emails only" : "Public — visible at checkout"}).`
      );
      setCreateForm(EMPTY_FORM);
      await load();
    } catch {
      setErr("Network error while creating coupon.");
    } finally {
      setSubmitting(false);
    }
  }

  function openEdit(row: AdminPromotionRow) {
    setMsg("");
    setErr("");
    setEditingId(row.id);
    setEditForm({
      code: row.code,
      title: row.title,
      kind: row.discount_kind,
      valueInput: String(row.discount_value / 100),
      minOrderRupees: String(row.min_order_paise / 100),
      maxDiscRupees: row.max_discount_paise !== null ? String(row.max_discount_paise / 100) : "",
      usageLimitTotal: row.usage_limit_total !== null ? String(row.usage_limit_total) : "",
      usageLimitPerCustomer:
        row.usage_limit_per_customer !== null ? String(row.usage_limit_per_customer) : "",
      startsAt: toDatetimeLocalValue(row.starts_at_ms),
      endsAt: toDatetimeLocalValue(row.ends_at_ms),
      visibility: row.visibility === "PRIVATE" ? "PRIVATE" : "PUBLIC",
      allowedEmails: getRowEmails(row),
      emailInput: "",
      isActive: row.is_active === 1,
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setMsg("");
    setErr("");
    const { payload, error } = buildPayloadFromForm(editForm, false);
    if (error || !payload) {
      setErr(error ?? "Please check coupon details.");
      return;
    }
    setSavingEdit(true);
    try {
      const res = await fetch(
        `/admin/api/admin/promotions/${encodeURIComponent(editingId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to update coupon.");
        return;
      }
      setMsg(`Coupon ${editForm.code} updated and synced live!`);
      setEditingId(null);
      await load();
    } catch {
      setErr("Network error while updating coupon.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function toggleActive(p: AdminPromotionRow) {
    setMsg("");
    setErr("");
    const res = await fetch(`/admin/api/admin/promotions/${encodeURIComponent(p.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: p.is_active !== 1 }),
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? "Failed to update coupon status.");
      return;
    }
    setMsg(`Coupon ${p.code} ${p.is_active === 1 ? "paused" : "activated"} live.`);
    await load();
  }

  async function handleDelete(p: AdminPromotionRow) {
    if (p.usage_count > 0) {
      setErr(`Coupon ${p.code} has already been used ${p.usage_count} time(s). Pause it instead of deleting.`);
      return;
    }
    if (!window.confirm(`Permanently delete coupon "${p.code}"?`)) return;
    setMsg("");
    setErr("");
    const res = await fetch(`/admin/api/admin/promotions/${encodeURIComponent(p.id)}`, {
      method: "DELETE",
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? "Failed to delete coupon.");
      return;
    }
    if (editingId === p.id) setEditingId(null);
    setMsg(`Coupon ${p.code} deleted.`);
    await load();
  }

  function renderFormFields(
    form: PromoFormState,
    setForm: React.Dispatch<React.SetStateAction<PromoFormState>>,
    isCreate: boolean
  ) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 12,
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Coupon Code</span>
            <input
              required
              disabled={!isCreate}
              placeholder="e.g. FESTIVE925"
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Offer Title</span>
            <input
              required
              placeholder="e.g. 15% Off Making Charges"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Discount Type</span>
            <select
              value={form.kind}
              onChange={(e) =>
                setForm((f) => ({ ...f, kind: e.target.value as PromotionDiscountKind }))
              }
              className="admin-input"
            >
              <option value="MAKING_CHARGE_PERCENT_BPS">Making Charge % Off</option>
              <option value="PERCENT_BPS">Order % Off</option>
              <option value="FLAT_PAISE">Flat ₹ Off</option>
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>
              {form.kind === "FLAT_PAISE" ? "Discount Amount (₹)" : "Discount Percent (%)"}
            </span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={form.kind === "FLAT_PAISE" ? undefined : "100"}
              required
              value={form.valueInput}
              onChange={(e) => setForm((f) => ({ ...f, valueInput: e.target.value }))}
              className="admin-input"
            />
          </label>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 12,
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Min Order Value (₹)</span>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={form.minOrderRupees}
              onChange={(e) => setForm((f) => ({ ...f, minOrderRupees: e.target.value }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Max Discount Cap (₹, optional)</span>
            <input
              type="number"
              min="1"
              placeholder="No cap"
              value={form.maxDiscRupees}
              onChange={(e) => setForm((f) => ({ ...f, maxDiscRupees: e.target.value }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Total Usage Limit (optional)</span>
            <input
              type="number"
              min="1"
              placeholder="Unlimited"
              value={form.usageLimitTotal}
              onChange={(e) => setForm((f) => ({ ...f, usageLimitTotal: e.target.value }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Max Uses Per Customer (optional)</span>
            <input
              type="number"
              min="1"
              placeholder="Unlimited"
              value={form.usageLimitPerCustomer}
              onChange={(e) =>
                setForm((f) => ({ ...f, usageLimitPerCustomer: e.target.value }))
              }
              className="admin-input"
            />
          </label>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 12,
            alignItems: "end",
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Start Date & Time (optional)</span>
            <input
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Expiry Date & Time (optional)</span>
            <input
              type="datetime-local"
              value={form.endsAt}
              onChange={(e) => setForm((f) => ({ ...f, endsAt: e.target.value }))}
              className="admin-input"
            />
          </label>
          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, paddingBottom: 10 }}>
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
            />
            <span>Active immediately</span>
          </label>
        </div>

        {/* Visibility Selector: Public vs Private (Email-Locked) */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 600 }}>Coupon Visibility</span>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, visibility: "PUBLIC" }))}
              style={{
                textAlign: "left",
                padding: "12px 14px",
                borderRadius: 8,
                cursor: "pointer",
                border: `1.5px solid ${form.visibility === "PUBLIC" ? "#0b0c10" : "var(--admin-border)"}`,
                background: form.visibility === "PUBLIC" ? "#0b0c10" : "#fff",
                color: form.visibility === "PUBLIC" ? "#fff" : "#18181b",
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600 }}>Public (All Customers)</div>
              <div style={{ fontSize: 11.5, opacity: 0.78, marginTop: 2 }}>
                Visible to every signed-in customer during checkout for 1-click apply.
              </div>
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, visibility: "PRIVATE" }))}
              style={{
                textAlign: "left",
                padding: "12px 14px",
                borderRadius: 8,
                cursor: "pointer",
                border: `1.5px solid ${form.visibility === "PRIVATE" ? "#0b0c10" : "var(--admin-border)"}`,
                background: form.visibility === "PRIVATE" ? "#0b0c10" : "#fff",
                color: form.visibility === "PRIVATE" ? "#fff" : "#18181b",
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600 }}>Private (Selected Emails Only)</div>
              <div style={{ fontSize: 11.5, opacity: 0.78, marginTop: 2 }}>
                Hidden from public offers. Visible &amp; redeemable only by chosen email IDs.
              </div>
            </button>
          </div>

          {form.visibility === "PRIVATE" ? (
            <EmailChipEditor
              emails={form.allowedEmails}
              emailInput={form.emailInput}
              onEmailInputChange={(val) => setForm((f) => ({ ...f, emailInput: val }))}
              onAddEmails={(next) => setForm((f) => ({ ...f, allowedEmails: next }))}
              onRemoveEmail={(email) =>
                setForm((f) => ({
                  ...f,
                  allowedEmails: f.allowedEmails.filter((x) => x !== email),
                }))
              }
              onError={setErr}
            />
          ) : null}
        </div>
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const filtered = items.filter((p) => {
    if (filter === "PUBLIC" && p.visibility === "PRIVATE") return false;
    if (filter === "PRIVATE" && p.visibility !== "PRIVATE") return false;
    if (filter === "ACTIVE" && p.is_active !== 1) return false;
    if (filter === "PAUSED" && p.is_active === 1) return false;
    if (!q) return true;
    const emails = getRowEmails(p);
    return (
      p.code.toLowerCase().includes(q) ||
      p.title.toLowerCase().includes(q) ||
      emails.some((email) => email.toLowerCase().includes(q))
    );
  });

  const publicCount = items.filter((p) => p.visibility !== "PRIVATE").length;
  const privateCount = items.filter((p) => p.visibility === "PRIVATE").length;
  const activeCount = items.filter((p) => p.is_active === 1).length;
  const pausedCount = items.filter((p) => p.is_active !== 1).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Promotions &amp; Coupons</h1>
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Real-time Public offers (visible to all at checkout) and Private email-locked coupons for VIP customers.
          </p>
        </div>
        <button
          type="button"
          className="admin-btn-outline"
          onClick={() => setShowCreateForm((v) => !v)}
        >
          {showCreateForm ? "Hide Create Form" : "+ Create Coupon"}
        </button>
      </div>

      <InfoBar
        title="Jewellery-Smart Real-Time Discounts"
        description="Discounting 'Making Charge %' protects your silver metal margin. Public coupons appear automatically for all shoppers at checkout; Private coupons are strictly hidden and verified server-side against the signed-in customer's email ID."
        affects={["Checkout Offers Picker", "Order Discounts", "GST Taxable Value"]}
      />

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

      {showCreateForm ? (
        <form onSubmit={(e) => void handleCreate(e)} className="admin-card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Create New Coupon</h2>
          {renderFormFields(createForm, setCreateForm, true)}
          <div>
            <button type="submit" disabled={submitting} className="admin-btn-primary">
              {submitting ? "Creating..." : "Create Coupon Live"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Inline Edit Panel */}
      {editingId ? (
        <form
          onSubmit={(e) => void handleSaveEdit(e)}
          className="admin-card"
          style={{
            padding: 20,
            border: "1.5px solid #0b0c10",
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
              Edit Coupon: {editForm.code}
            </h2>
            <button
              type="button"
              className="admin-btn-secondary"
              style={{ height: 30, fontSize: 12 }}
              onClick={() => setEditingId(null)}
            >
              Cancel
            </button>
          </div>
          {renderFormFields(editForm, setEditForm, false)}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" disabled={savingEdit} className="admin-btn-primary">
              {savingEdit ? "Saving..." : "Save Changes Live"}
            </button>
            <button
              type="button"
              className="admin-btn-secondary"
              onClick={() => setEditingId(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {/* Search & Filter Bar */}
      <div style={{ display: "flex", gap: 10, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by code, title, or allowed email..."
          className="admin-input"
          style={{ flex: "1 1 260px", maxWidth: 380 }}
        />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {(
            [
              ["ALL", `All (${items.length})`],
              ["PUBLIC", `Public (${publicCount})`],
              ["PRIVATE", `Private (${privateCount})`],
              ["ACTIVE", `Active (${activeCount})`],
              ["PAUSED", `Paused (${pausedCount})`],
            ] as Array<[PromotionFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={filter === key ? "admin-btn-primary" : "admin-btn-outline"}
              style={{ height: 32, padding: "0 12px", fontSize: 12 }}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        headers={["Code", "Visibility", "Offer & Schedule", "Discount", "Min Order", "Usage", "Status", "Actions"]}
        emptyText={loading ? "Loading coupons..." : "No coupons match your filter."}
        rows={filtered.map((p) => {
          const emails = getRowEmails(p);
          const status = getLiveStatus(p, nowMs);
          const isPrivate = p.visibility === "PRIVATE";
          return [
            <strong key="c">{p.code}</strong>,
            <div key="vis" style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <span
                className="admin-badge"
                style={
                  isPrivate
                    ? { background: "#0b0c10", color: "#ffffff", width: "fit-content" }
                    : { background: "#eff6ff", color: "#1d4ed8", width: "fit-content" }
                }
              >
                {isPrivate ? "Private" : "Public"}
              </span>
              {isPrivate ? (
                <span
                  style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}
                  title={emails.join(", ")}
                >
                  {emails.length} email{emails.length === 1 ? "" : "s"}
                </span>
              ) : (
                <span style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>
                  All shoppers
                </span>
              )}
            </div>,
            <div key="t" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontWeight: 500 }}>{p.title}</span>
              <span style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>
                {DISCOUNT_KIND_LABELS[p.discount_kind]}
                {p.ends_at_ms ? ` · Ends ${formatShortDate(p.ends_at_ms)}` : " · No expiry"}
              </span>
            </div>,
            <div key="v" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontWeight: 600 }}>
                {p.discount_kind === "FLAT_PAISE"
                  ? formatInrPaise(p.discount_value)
                  : `${(p.discount_value / 100).toFixed(2)}%`}
              </span>
              {p.max_discount_paise !== null ? (
                <span style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>
                  Max {formatInrPaise(p.max_discount_paise)}
                </span>
              ) : null}
            </div>,
            formatInrPaise(p.min_order_paise),
            <div key="u" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span>
                {p.usage_count}
                {p.usage_limit_total !== null ? ` / ${p.usage_limit_total}` : ""}
              </span>
              {p.usage_limit_per_customer !== null ? (
                <span style={{ fontSize: 11, color: "var(--admin-ink-subtle)" }}>
                  Max {p.usage_limit_per_customer}/customer
                </span>
              ) : null}
            </div>,
            <span key="s" className={status.badgeClass}>
              {status.label}
            </span>,
            <div key="a" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              <button
                type="button"
                className="admin-btn-outline"
                style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
                onClick={() => openEdit(p)}
              >
                Edit
              </button>
              <button
                type="button"
                className="admin-btn-outline"
                style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
                onClick={() => void toggleActive(p)}
              >
                {p.is_active === 1 ? "Pause" : "Activate"}
              </button>
              {p.usage_count === 0 ? (
                <button
                  type="button"
                  className="admin-btn-secondary"
                  style={{ height: 28, padding: "0 10px", fontSize: 11.5, color: "var(--admin-danger-ink)" }}
                  onClick={() => void handleDelete(p)}
                >
                  Delete
                </button>
              ) : null}
            </div>,
          ];
        })}
      />
    </div>
  );
}
