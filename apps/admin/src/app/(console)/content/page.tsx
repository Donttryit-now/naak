"use client";

import { useEffect, useState } from "react";
import { InfoBar, InfoTip } from "../../../components/ui/info-bar";

interface CmsBlock {
  id: string;
  slug: string;
  sectionType: "HERO_BANNER" | "PURITY_GUIDE" | "POLICY_PAGE" | "ANNOUNCEMENT_BAR" | "EDITORIAL_STORY";
  title: string;
  payload: Record<string, unknown>;
  isPublished: boolean;
  updatedAt: string;
}

const SECTION_DESCRIPTIONS: Record<string, string> = {
  "home-hero": "Main full-width banner at the top of the homepage (heading, subheading, button, background image).",
  "home-editorial-split": "Two side-by-side editorial showcase cards (Divine Collection & Silver Jewellery Edit).",
  "home-categories": "Shop by Category heading and the 3 main cards (Jewellery, Pooja, Dining).",
  "home-gender": "Shop by Gender heading, description, and Women/Men/Kids cards.",
  "home-occasion": "Shop by Occasion heading, description, and Marriages/Housewarming/Festivals cards.",
  "home-merchandising": "Titles and button labels for Best Sellers, New Arrivals, and Explore Collection shelves.",
  "home-announcement": "Optional top announcement bar text & link.",
  "silver-guide": "Educational silver purity & BIS hallmark guide content.",
  "jewellery-care": "Care instructions shown to customers.",
  about: "Brand story, showroom address, proprietor & contact details for Shri Gaajanmaa Silver.",
  "policy-shipping": "Insured pan-India dispatch, packaging seal & OTP delivery policy (/policies/shipping).",
  "policy-returns": "Cancellation, 7-day unboxing-video return & Razorpay refund timeline policy (/policies/returns).",
  "policy-privacy": "DPDP Act 2023 privacy policy & Grievance Officer details (/policies/privacy).",
  "policy-terms": "Terms of service, live silver rate billing & Visakhapatnam jurisdiction (/policies/terms).",
};

export default function AdminContentPage() {
  const [blocks, setBlocks] = useState<CmsBlock[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("home-hero");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftPublished, setDraftPublished] = useState(true);
  const [draftPayload, setDraftPayload] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function load(keepSlug?: string) {
    const res = await fetch("/admin/api/admin/content/blocks", { cache: "no-store" });
    const data = (await res.json()) as { items?: CmsBlock[]; error?: { message?: string } };
    if (!res.ok) {
      setErr(data.error?.message ?? "Failed to load content blocks.");
      return;
    }
    const list = data.items ?? [];
    setBlocks(list);
    const target = list.find((b) => b.slug === (keepSlug ?? selectedSlug)) ?? list[0];
    if (target) {
      setSelectedSlug(target.slug);
      setDraftTitle(target.title);
      setDraftPublished(target.isPublished);
      setDraftPayload(structuredClone(target.payload ?? {}));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function pickBlock(b: CmsBlock) {
    setSelectedSlug(b.slug);
    setDraftTitle(b.title);
    setDraftPublished(b.isPublished);
    setDraftPayload(structuredClone(b.payload ?? {}));
    setMsg("");
    setErr("");
  }

  async function uploadBannerImage(file: File, onUrl: (r2Key: string) => void, fieldKey: string) {
    setUploadingField(fieldKey);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/admin/api/admin/media/upload?purpose=COLLECTION_HERO", {
        method: "POST",
        body: fd,
      });
      const body = (await res.json()) as { r2Key?: string; error?: { message?: string } };
      if (!res.ok || !body.r2Key) {
        setErr(body.error?.message ?? "Image upload failed.");
        return;
      }
      onUrl(body.r2Key);
      setMsg("Image uploaded to Cloudflare R2. Click 'Save & Publish Live' to apply.");
    } finally {
      setUploadingField(null);
    }
  }

  async function saveBlock() {
    const current = blocks.find((b) => b.slug === selectedSlug);
    if (!current) return;
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/admin/api/admin/content/blocks/${encodeURIComponent(selectedSlug)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionType: current.sectionType,
          title: draftTitle.trim(),
          payload: draftPayload,
          isPublished: draftPublished,
        }),
      });
      const body = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErr(body.error?.message ?? "Failed to save section.");
        return;
      }
      setMsg(`Saved "${draftTitle}" — live Storefront cache purged and updated immediately!`);
      await load(selectedSlug);
    } finally {
      setSaving(false);
    }
  }

  const current = blocks.find((b) => b.slug === selectedSlug);

  function setField(key: string, val: unknown) {
    setDraftPayload((prev) => ({ ...prev, [key]: val }));
  }

  function updateArrayItem(arrayKey: string, idx: number, field: string, val: string) {
    setDraftPayload((prev) => {
      const arr = Array.isArray(prev[arrayKey]) ? [...(prev[arrayKey] as Array<Record<string, unknown>>)] : [];
      arr[idx] = { ...(arr[idx] ?? {}), [field]: val };
      return { ...prev, [arrayKey]: arr };
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Storefront Content Editor</h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Edit every homepage section, heading, call-to-action, banner image, and brand guide live—zero code changes needed.
        </p>
      </div>

      <InfoBar
        title="Live Storefront Sync (Zero Design Breakage)"
        description="Saving any section here updates Cloudflare D1 and clears the edge cache instantly. Your exact Storefront layout, Manrope fonts, spacing, and mobile responsiveness stay completely protected—only the text, links, and images change."
        affects={["Homepage Sections", "Editorial Banners", "Brand Guides"]}
      />

      {msg ? <p style={{ margin: 0, color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 18, alignItems: "start" }}>
        <div className="admin-card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 4 }}>
          {blocks.map((b) => {
            const active = b.slug === selectedSlug;
            return (
              <button
                key={b.slug}
                type="button"
                onClick={() => pickBlock(b)}
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  borderRadius: 6,
                  border: 0,
                  cursor: "pointer",
                  background: active ? "#0b0c10" : "transparent",
                  color: active ? "#ffffff" : "#27272a",
                }}
              >
                <div style={{ fontSize: 13, fontWeight: active ? 600 : 500 }}>{b.title}</div>
                <div style={{ fontSize: 10.5, opacity: 0.72, marginTop: 2 }}>{b.slug}</div>
              </button>
            );
          })}
        </div>

        {current ? (
          <div className="admin-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div>
                <h2 style={{ margin: "0 0 4px", fontSize: 17, fontWeight: 600 }}>{current.title}</h2>
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--admin-ink-subtle)" }}>
                  {SECTION_DESCRIPTIONS[current.slug] ?? "Editable CMS content block."}
                </p>
              </div>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                <input type="checkbox" checked={draftPublished} onChange={(e) => setDraftPublished(e.target.checked)} />
                Published
              </label>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              <span>Internal Block Title</span>
              <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} className="admin-input" />
            </label>

            {Object.entries(draftPayload).map(([key, value]) => {
              if (typeof value === "string") {
                const isLong = key === "body" || key === "description" || value.length > 90;
                const isImage = key.toLowerCase().includes("imagesrc");
                return (
                  <div key={key} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                    <label style={{ fontSize: 12, fontWeight: 500 }}>
                      {key}
                      {isImage ? <InfoTip text="Upload a new photo directly to Cloudflare R2 or paste an image URL/path." /> : null}
                    </label>
                    {isLong ? (
                      <textarea rows={3} value={value} onChange={(e) => setField(key, e.target.value)} className="admin-input" style={{ height: "auto", padding: 10 }} />
                    ) : (
                      <input value={value} onChange={(e) => setField(key, e.target.value)} className="admin-input" />
                    )}
                    {isImage ? (
                      <input
                        type="file"
                        accept="image/jpeg,image/webp,image/avif"
                        disabled={uploadingField === key}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void uploadBannerImage(f, (r2Key) => setField(key, r2Key), key);
                        }}
                        style={{ fontSize: 12 }}
                      />
                    ) : null}
                  </div>
                );
              }
              if (typeof value === "boolean") {
                return (
                  <label key={key} style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                    <input type="checkbox" checked={value} onChange={(e) => setField(key, e.target.checked)} />
                    <span>{key}</span>
                  </label>
                );
              }
              if (Array.isArray(value)) {
                return (
                  <div key={key} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-muted)" }}>
                      {key} ({value.length} cards)
                    </div>
                    {value.map((item, idx) => {
                      const obj = (item ?? {}) as Record<string, unknown>;
                      return (
                        <div key={idx} style={{ padding: 14, borderRadius: 8, background: "#fafafa", border: "1px solid var(--admin-border)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                          {Object.entries(obj).map(([fKey, fVal]) => {
                            if (typeof fVal !== "string" || fKey === "id" || fKey === "slug") return null;
                            const isImg = fKey.toLowerCase().includes("imagesrc");
                            return (
                              <div key={fKey} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                <label style={{ fontSize: 11.5, color: "var(--admin-ink-muted)" }}>Card #{idx + 1} · {fKey}</label>
                                <input value={fVal} onChange={(e) => updateArrayItem(key, idx, fKey, e.target.value)} className="admin-input" />
                                {isImg ? (
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/webp,image/avif"
                                    disabled={uploadingField === `${key}-${idx}`}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) void uploadBannerImage(f, (r2Key) => updateArrayItem(key, idx, fKey, r2Key), `${key}-${idx}`);
                                    }}
                                    style={{ fontSize: 11 }}
                                  />
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                );
              }
              return null;
            })}

            <button type="button" disabled={saving} className="admin-btn-primary" style={{ width: "fit-content" }} onClick={() => void saveBlock()}>
              {saving ? "Publishing..." : "Save & Publish Live"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
