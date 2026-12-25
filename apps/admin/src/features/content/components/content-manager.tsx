"use client";

import { useEffect, useState } from "react";
import {
  ImageInput,
  resolveAdminMediaPreviewUrl,
} from "../../../components/ui/image-input";
import { InfoBar } from "../../../components/ui/info-bar";
import { formatInrPaise } from "../../../lib/config/api";
import {
  DEFAULT_HOME_LAYOUT,
  getShelfFieldKeys,
  parseHomeLayoutSections,
} from "../shelf-helpers";
import {
  buildStaticPageList,
  getBuiltInStaticPage,
  getStaticPageRoutePath,
  normalizeSiteContactPayload,
  normalizeStaticPagePayload,
  SITE_CONTACT_SLUG,
} from "../static-pages-helpers";
import type {
  StaticPageEntry,
  StaticPageSubsectionDraft,
} from "../static-pages-helpers";
import type {
  CmsBlock,
  CmsSectionType,
  HomeLayoutSectionEntry,
  HomeProductShelfKey,
  HomeSectionKind,
  ShelfCategorySummary,
  ShelfProductSummary,
} from "../types";

const KIND_LABELS: Record<HomeSectionKind, string> = {
  hero: "Hero Banner",
  "feature-banner": "Feature Banner",
  "editorial-split": "Split Cards",
  categories: "Category Row",
  gender: "Gender Grid",
  occasion: "Occasion Grid",
  "showcase-grid": "Card Grid",
  "product-shelf": "Product Shelf",
};

const SECTION_TYPE_OPTIONS: Array<{ value: CmsSectionType; label: string }> = [
  { value: "POLICY_PAGE", label: "Policy Page" },
  { value: "PURITY_GUIDE", label: "Guide Page" },
  { value: "EDITORIAL_STORY", label: "Brand / Editorial" },
];

const CHROME_HEADER_ID = "chrome-header";
const CHROME_FOOTER_ID = "chrome-footer";

const DEFAULT_HEADER_PAYLOAD: Record<string, unknown> = {
  searchPlaceholder: "Search Products...",
  showSearch: true,
  showAccount: true,
  showWishlist: true,
  showCart: true,
};

const DEFAULT_FOOTER_PAYLOAD: Record<string, unknown> = {
  brandName: "SHRI GAAJANMAA SILVER",
  brandNote:
    "Exclusive Silver Showroom · # 10-168, Gopalapatnam, Visakhapatnam - 530027 · +91 93814 27180 · care@shrigaajanmaasilver.com",
  legalText: "© 2026 Shri Gaajanmaa Silver. All rights reserved.",
  purityText: "925 Sterling Silver · Hallmarked",
  columns: [
    {
      id: "col-shop",
      heading: "Shop",
      links: [
        { label: "Collections", href: "/collections/all" },
        { label: "Categories", href: "/categories/all" },
        { label: "Best Sellers", href: "/collections/best-sellers" },
        { label: "New Arrivals", href: "/collections/new-arrivals" },
      ],
    },
    {
      id: "col-guide",
      heading: "Guide",
      links: [
        { label: "Silver Guide", href: "/silver-guide" },
        { label: "Jewellery Care", href: "/jewellery-care" },
        { label: "About Us", href: "/about" },
      ],
    },
    {
      id: "col-policies",
      heading: "Policies",
      links: [
        { label: "Shipping & Delivery", href: "/policies/shipping" },
        { label: "Returns & Exchange", href: "/policies/returns" },
        { label: "Privacy Policy", href: "/policies/privacy" },
        { label: "Terms of Service", href: "/policies/terms" },
      ],
    },
  ],
};

function getStorefrontBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_STOREFRONT_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location.port === "3002") {
    return "http://localhost:3000";
  }
  return "/";
}

const SECTION_DESCRIPTIONS: Record<string, string> = {
  "site-header": "Global storefront top bar: search bar placeholder and Account / Wishlist / Cart icon visibility.",
  "site-footer": "Global storefront footer: brand name, address note, legal & purity text, and all navigation columns & links.",
  "home-hero": "Main full-width banner at the top of the homepage (heading, subheading, button, background image).",
  "home-editorial-split": "Editorial showcase panels displayed side-by-side.",
  "home-categories": "Shop by Category cards and expandable subcategory cards.",
  "home-gender": "Shop by Gender heading, description, and cards.",
  "home-occasion": "Shop by Occasion heading, description, and cards.",
  "home-merchandising": "Titles and button labels for Best Sellers, New Arrivals, and Explore Collection shelves.",
  "home-announcement": "Top announcement bar shown above the homepage hero when enabled.",
  "home-layout": "Master ordered list of sections displayed on the storefront homepage.",
  "silver-guide": "Educational silver purity & BIS hallmark guide content.",
  "jewellery-care": "Care instructions shown to customers.",
  about: "Brand story, showroom address, proprietor & contact details.",
  "policy-shipping": "Insured pan-India dispatch, packaging seal & OTP delivery policy (/policies/shipping).",
  "policy-returns": "Cancellation, return & refund timeline policy (/policies/returns).",
  "policy-privacy": "DPDP Act 2023 privacy policy & Grievance Officer details (/policies/privacy).",
  "policy-terms": "Terms of service, live silver rate billing & jurisdiction (/policies/terms).",
};

const FIELD_LABELS: Record<string, string> = {
  heading: "Heading",
  subheading: "Subheading",
  description: "Description",
  ctaLabel: "Button Label",
  ctaHref: "Button Link",
  ctaAriaLabel: "Accessibility Label",
  imageSrc: "Image URL / R2 Key",
  imageAlt: "Image Alt Text",
  label: "Card Title",
  href: "Card Link",
  slug: "URL Slug",
  text: "Bar Text",
  subtitle: "Subtitle",
  lastUpdated: "Last Updated",
  body: "Intro / Body Text",
  categorySlug: "Category Filter Slug (optional)",
  limit: "Number of Products (1-24)",
  offset: "Skip First N Products",
  bestSellersHeading: "Heading",
  bestSellersCtaLabel: "Button Label",
  bestSellersCtaHref: "Button Link",
  newArrivalsHeading: "Heading",
  newArrivalsCtaLabel: "Button Label",
  newArrivalsCtaHref: "Button Link",
  exploreHeading: "Heading",
  exploreCtaLabel: "Button Label",
  exploreCtaHref: "Button Link",
  searchPlaceholder: "Search Input Placeholder",
  showSearch: "Show Search Bar",
  showAccount: "Show Account Icon",
  showWishlist: "Show Wishlist Icon",
  showCart: "Show Cart Icon",
  brandName: "Brand Name",
  brandNote: "Showroom Address / Contact Note",
  legalText: "Copyright / Legal Text",
  purityText: "Purity Tagline (Bottom Right)",
};

function isImageFieldKey(key: string): boolean {
  const lower = key.toLowerCase();
  return (
    lower.includes("imagesrc") ||
    lower.includes("imageurl") ||
    lower.includes("thumbnail") ||
    lower.includes("bannerimage") ||
    lower.includes("heromedia")
  );
}

const DEFAULT_CATEGORY_SUBCATEGORIES: Record<string, Array<Record<string, unknown>>> = {
  jewellery: [
    {
      id: "sub-chains",
      label: "Chains",
      href: "/categories/chains",
      imageSrc: "/images/categories/chains.jpg",
      imageAlt: "925 sterling silver chains",
    },
    {
      id: "sub-bangles",
      label: "Bangles",
      href: "/categories/bracelets",
      imageSrc: "/images/categories/bangles.jpg",
      imageAlt: "925 sterling silver bangles",
    },
    {
      id: "sub-foot-chains",
      label: "Foot Chains",
      href: "/categories/anklets",
      imageSrc: "/images/categories/foot-chains.jpg",
      imageAlt: "925 sterling silver foot chains and anklets",
    },
    {
      id: "sub-rings",
      label: "Rings",
      href: "/categories/rings",
      imageSrc: "/images/categories/statement-rings.jpg",
      imageAlt: "925 sterling silver rings",
    },
  ],
  pooja: [
    {
      id: "sub-silver-diya",
      label: "Silver Diya",
      href: "/categories/pooja",
      imageSrc: "/images/categories/pooja.jpg",
      imageAlt: "925 pure silver diya",
    },
    {
      id: "sub-silver-kalash",
      label: "Silver Kalash",
      href: "/categories/pooja",
      imageSrc: "/images/categories/pooja.jpg",
      imageAlt: "925 pure silver kalash",
    },
    {
      id: "sub-pooja-thali",
      label: "Pooja Thali",
      href: "/categories/pooja",
      imageSrc: "/images/categories/pooja.jpg",
      imageAlt: "925 pure silver pooja thali",
    },
    {
      id: "sub-silver-idols",
      label: "Silver Idols",
      href: "/categories/pooja",
      imageSrc: "/images/categories/pooja.jpg",
      imageAlt: "925 pure silver idols",
    },
  ],
  dining: [
    {
      id: "sub-silver-bowls",
      label: "Silver Bowls",
      href: "/categories/dining",
      imageSrc: "/images/categories/dining.jpg",
      imageAlt: "925 pure silver bowls",
    },
    {
      id: "sub-silver-glasses",
      label: "Silver Glasses",
      href: "/categories/dining",
      imageSrc: "/images/categories/dining.jpg",
      imageAlt: "925 pure silver glasses",
    },
    {
      id: "sub-serving-spoons",
      label: "Serving Spoons",
      href: "/categories/dining",
      imageSrc: "/images/categories/dining.jpg",
      imageAlt: "925 pure silver serving spoons",
    },
    {
      id: "sub-dinner-thali",
      label: "Dinner Thali",
      href: "/categories/dining",
      imageSrc: "/images/categories/dining.jpg",
      imageAlt: "925 pure silver dinner thali",
    },
  ],
};

function getCategorySubcategories(
  item: Record<string, unknown>
): Array<Record<string, unknown>> {
  if (Array.isArray(item.subcategories)) {
    return item.subcategories as Array<Record<string, unknown>>;
  }
  const slugKey = typeof item.slug === "string" ? item.slug.trim().toLowerCase() : "";
  const idKey =
    typeof item.id === "string"
      ? item.id.trim().toLowerCase().replace(/^cat-/, "")
      : "";
  const labelKey = typeof item.label === "string" ? item.label.trim().toLowerCase() : "";
  const matched =
    DEFAULT_CATEGORY_SUBCATEGORIES[slugKey] ??
    DEFAULT_CATEGORY_SUBCATEGORIES[idKey] ??
    DEFAULT_CATEGORY_SUBCATEGORIES[labelKey];
  return matched ? structuredClone(matched) : [];
}

function moveItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const nextIdx = index + delta;
  if (nextIdx < 0 || nextIdx >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(index, 1);
  if (item === undefined) return list;
  copy.splice(nextIdx, 0, item);
  return copy;
}

function slugifyId(input: string, fallback: string): string {
  const clean = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean || fallback;
}

export function ContentManager() {
  const [tab, setTab] = useState<"homepage" | "static-pages">("homepage");
  const [blocks, setBlocks] = useState<CmsBlock[]>([]);
  const [layoutSections, setLayoutSections] = useState<HomeLayoutSectionEntry[]>(DEFAULT_HOME_LAYOUT);
  const [selectedSectionId, setSelectedSectionId] = useState<string>("sec-hero");
  const [selectedStaticSlug, setSelectedStaticSlug] = useState<string>("about");

  const [draftTitle, setDraftTitle] = useState("");
  const [draftPublished, setDraftPublished] = useState(true);
  const [draftPayload, setDraftPayload] = useState<Record<string, unknown>>({});

  // Announcement Bar quick draft
  const [annEnabled, setAnnEnabled] = useState(false);
  const [annText, setAnnText] = useState("");
  const [annHref, setAnnHref] = useState("");
  const [savingAnn, setSavingAnn] = useState(false);

  // Add Section modal/panel state
  const [showAddSection, setShowAddSection] = useState(false);
  const [newSectionKind, setNewSectionKind] = useState<HomeSectionKind>("feature-banner");
  const [newSectionLabel, setNewSectionLabel] = useState("");

  // Add Static Page form state (Static Pages tab)
  const [showAddStaticPage, setShowAddStaticPage] = useState(false);
  const [newPageSlug, setNewPageSlug] = useState("");
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageType, setNewPageType] = useState<CmsSectionType>("POLICY_PAGE");

  const [catalogueProducts, setCatalogueProducts] = useState<ShelfProductSummary[]>([]);
  const [catalogueCategories, setCatalogueCategories] = useState<ShelfCategorySummary[]>([]);
  const [shelfSearch, setShelfSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingLayout, setSavingLayout] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  function syncDraftFromBlock(
    block: CmsBlock | undefined,
    fallbackTitle = "",
    fallbackPayload: Record<string, unknown> = {}
  ) {
    if (!block) {
      setDraftTitle(fallbackTitle);
      setDraftPublished(true);
      setDraftPayload(structuredClone(fallbackPayload));
      setIsDirty(false);
      return;
    }
    setDraftTitle(block.title);
    setDraftPublished(block.isPublished);
    setDraftPayload(structuredClone(block.payload ?? fallbackPayload));
    setIsDirty(false);
  }

  function syncDraftFromStaticPage(entry: StaticPageEntry) {
    setDraftTitle(entry.title);
    setDraftPublished(entry.isPublished);
    const normalized = normalizeStaticPagePayload(
      entry.block?.payload,
      entry.definition,
      entry.sectionType
    );
    setDraftPayload(normalized as unknown as Record<string, unknown>);
    setIsDirty(false);
  }

  function resolveChromeDefaults(idOrSlug: string): { slug: string; title: string; payload: Record<string, unknown> } | null {
    if (idOrSlug === CHROME_HEADER_ID || idOrSlug === "site-header") {
      return { slug: "site-header", title: "Site Header Bar", payload: DEFAULT_HEADER_PAYLOAD };
    }
    if (idOrSlug === CHROME_FOOTER_ID || idOrSlug === "site-footer") {
      return { slug: "site-footer", title: "Site Footer", payload: DEFAULT_FOOTER_PAYLOAD };
    }
    return null;
  }

  async function load(opts?: { keepSectionId?: string; keepStaticSlug?: string; activeTab?: "homepage" | "static-pages" }) {
    try {
      const [cmsRes, catRes] = await Promise.all([
        fetch("/admin/api/admin/content/blocks", { cache: "no-store" }),
        fetch("/admin/api/admin/catalogue/products", { cache: "no-store" }),
      ]);
      const data = (await cmsRes.json()) as { items?: CmsBlock[]; error?: { message?: string } };
      if (!cmsRes.ok) {
        setErr(data.error?.message ?? "Failed to load content blocks.");
        return;
      }
      if (catRes.ok) {
        const catData = (await catRes.json()) as {
          items?: ShelfProductSummary[];
          categories?: ShelfCategorySummary[];
        };
        setCatalogueProducts(catData.items ?? []);
        setCatalogueCategories(catData.categories ?? []);
      }

      const list = data.items ?? [];
      setBlocks(list);

      const layoutBlock = list.find((b) => b.slug === "home-layout");
      const sections = parseHomeLayoutSections(layoutBlock);
      setLayoutSections(sections);

      const annBlock = list.find((b) => b.slug === "home-announcement");
      if (annBlock) {
        const p = annBlock.payload ?? {};
        setAnnEnabled(p.enabled === true && annBlock.isPublished);
        setAnnText(typeof p.text === "string" ? p.text : "");
        setAnnHref(typeof p.href === "string" ? p.href : "");
      }

      const staticList = buildStaticPageList(list);
      const effectiveTab = opts?.activeTab ?? tab;
      const targetSecId = opts?.keepSectionId ?? selectedSectionId;

      if (effectiveTab === "homepage") {
        const chrome = resolveChromeDefaults(targetSecId);
        if (chrome) {
          setSelectedSectionId(targetSecId);
          syncDraftFromBlock(
            list.find((b) => b.slug === chrome.slug),
            chrome.title,
            chrome.payload
          );
        } else {
          const matchedSec = sections.find((s) => s.id === targetSecId) ?? sections[0];
          if (matchedSec) {
            setSelectedSectionId(matchedSec.id);
            syncDraftFromBlock(
              list.find((b) => b.slug === matchedSec.slug),
              matchedSec.label
            );
          }
        }
      } else {
        const matchedSec = sections.find((s) => s.id === targetSecId) ?? sections[0];
        if (matchedSec && !resolveChromeDefaults(targetSecId)) {
          setSelectedSectionId(matchedSec.id);
        }
      }

      const targetSlug = opts?.keepStaticSlug ?? selectedStaticSlug;
      if (targetSlug === SITE_CONTACT_SLUG) {
        setSelectedStaticSlug(SITE_CONTACT_SLUG);
        if (effectiveTab === "static-pages") {
          const contactBlock = list.find((b) => b.slug === SITE_CONTACT_SLUG);
          setDraftTitle(contactBlock?.title ?? "Showroom & Grievance Contact Card");
          setDraftPublished(contactBlock ? contactBlock.isPublished : true);
          setDraftPayload(normalizeSiteContactPayload(contactBlock?.payload));
          setIsDirty(false);
        }
      } else {
        const matchedStatic =
          staticList.find((p) => p.slug === targetSlug) ?? staticList[0];
        if (matchedStatic) {
          setSelectedStaticSlug(matchedStatic.slug);
          if (effectiveTab === "static-pages") {
            syncDraftFromStaticPage(matchedStatic);
          }
        }
      }
    } catch {
      setErr("Network error while loading CMS blocks.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function upsertBlock(
    slug: string,
    sectionType: CmsSectionType,
    title: string,
    payload: Record<string, unknown>,
    isPublished: boolean
  ): Promise<boolean> {
    const res = await fetch(`/admin/api/admin/content/blocks/${encodeURIComponent(slug)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionType, title, payload, isPublished }),
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? `Failed to save ${slug}.`);
      return false;
    }
    return true;
  }

  async function saveLayout(nextSections: HomeLayoutSectionEntry[], statusMsg?: string): Promise<boolean> {
    setSavingLayout(true);
    setErr("");
    try {
      const ok = await upsertBlock(
        "home-layout",
        "EDITORIAL_STORY",
        "Homepage Layout & Section Order",
        { sections: nextSections },
        true
      );
      if (ok) {
        setLayoutSections(nextSections);
        if (statusMsg) setMsg(statusMsg);
        await load({ keepSectionId: selectedSectionId, keepStaticSlug: selectedStaticSlug });
      }
      return ok;
    } finally {
      setSavingLayout(false);
    }
  }

  function selectChromeSection(id: typeof CHROME_HEADER_ID | typeof CHROME_FOOTER_ID) {
    const chrome = resolveChromeDefaults(id);
    if (!chrome) return;
    setTab("homepage");
    setSelectedSectionId(id);
    syncDraftFromBlock(
      blocks.find((b) => b.slug === chrome.slug),
      chrome.title,
      chrome.payload
    );
    setMsg("");
    setErr("");
  }

  function selectHomepageSection(section: HomeLayoutSectionEntry) {
    setTab("homepage");
    setSelectedSectionId(section.id);
    syncDraftFromBlock(
      blocks.find((b) => b.slug === section.slug),
      section.label
    );
    setMsg("");
    setErr("");
  }

  function selectSiteContactCard(blockList: CmsBlock[] = blocks) {
    const contactBlock = blockList.find((b) => b.slug === SITE_CONTACT_SLUG);
    setTab("static-pages");
    setSelectedStaticSlug(SITE_CONTACT_SLUG);
    setDraftTitle(contactBlock?.title ?? "Showroom & Grievance Contact Card");
    setDraftPublished(contactBlock ? contactBlock.isPublished : true);
    setDraftPayload(normalizeSiteContactPayload(contactBlock?.payload));
    setIsDirty(false);
    setMsg("");
    setErr("");
  }

  function selectStaticPage(entry: StaticPageEntry) {
    setTab("static-pages");
    setSelectedStaticSlug(entry.slug);
    syncDraftFromStaticPage(entry);
    setMsg("");
    setErr("");
  }

  async function saveAnnouncementBar() {
    setSavingAnn(true);
    setMsg("");
    setErr("");
    try {
      const ok = await upsertBlock(
        "home-announcement",
        "ANNOUNCEMENT_BAR",
        "Top Announcement Bar",
        {
          text: annText.trim(),
          href: annHref.trim(),
          enabled: annEnabled,
        },
        annEnabled
      );
      if (ok) {
        setMsg(annEnabled ? "Announcement bar enabled and published live!" : "Announcement bar hidden on storefront.");
        await load({ keepSectionId: selectedSectionId });
      }
    } finally {
      setSavingAnn(false);
    }
  }

  async function handleReorderSection(idx: number, delta: -1 | 1) {
    const next = moveItem(layoutSections, idx, delta);
    if (next === layoutSections) return;
    await saveLayout(next, "Section order updated live on Storefront.");
  }

  async function handleToggleSectionVisibility(idx: number) {
    const target = layoutSections[idx];
    if (!target) return;
    const next = layoutSections.map((s, i) =>
      i === idx ? { ...s, visible: !s.visible } : s
    );
    await saveLayout(
      next,
      target.visible
        ? `"${target.label}" hidden from homepage.`
        : `"${target.label}" is now visible on homepage.`
    );
  }

  async function handleDeleteSection(idx: number) {
    const target = layoutSections[idx];
    if (!target) return;
    const isCustom = target.slug.startsWith("home-custom-");
    const confirmMsg = isCustom
      ? `Delete custom section "${target.label}" permanently?`
      : `Remove "${target.label}" from the homepage? (You can re-add it anytime from + Add Section.)`;
    if (!window.confirm(confirmMsg)) return;

    setErr("");
    setMsg("");
    const next = layoutSections.filter((_, i) => i !== idx);
    const saved = await saveLayout(next);
    if (!saved) return;

    if (isCustom) {
      await fetch(`/admin/api/admin/content/blocks/${encodeURIComponent(target.slug)}`, {
        method: "DELETE",
      });
    }
    setMsg(`Removed "${target.label}" from homepage.`);
    const fallback = next[0];
    if (fallback) {
      setSelectedSectionId(fallback.id);
      syncDraftFromBlock(blocks.find((b) => b.slug === fallback.slug), fallback.label);
    }
    await load({ keepSectionId: fallback?.id });
  }

  async function handleAddSection() {
    setErr("");
    setMsg("");
    const stamp = Date.now();
    const label = newSectionLabel.trim() || KIND_LABELS[newSectionKind];

    let slug = "";
    let sectionType: CmsSectionType = "EDITORIAL_STORY";
    let defaultPayload: Record<string, unknown> = {};
    let useExisting = false;

    switch (newSectionKind) {
      case "hero":
        if (!layoutSections.some((s) => s.slug === "home-hero")) {
          slug = "home-hero";
          useExisting = Boolean(blocks.find((b) => b.slug === "home-hero"));
        } else {
          slug = `home-custom-hero-${stamp}`;
        }
        sectionType = "HERO_BANNER";
        defaultPayload = {
          heading: label,
          subheading: "Handcrafted BIS Hallmarked 925 Silver",
          ctaLabel: "Shop Now",
          ctaHref: "/collections/all",
          imageSrc: "/images/hero-banner.jpg",
          imageAlt: label,
        };
        break;
      case "feature-banner":
        slug = `home-custom-banner-${stamp}`;
        sectionType = "HERO_BANNER";
        defaultPayload = {
          heading: label,
          ctaLabel: "Explore Now",
          ctaHref: "/collections/all",
          imageSrc: "/images/hero-silver.jpg",
          imageAlt: label,
        };
        break;
      case "editorial-split":
        slug = `home-custom-split-${stamp}`;
        defaultPayload = {
          panels: [
            {
              id: `panel-${stamp}-1`,
              heading: "Featured Edit",
              ctaLabel: "Shop",
              ctaHref: "/collections/all",
              imageSrc: "/images/divine-collection.jpg",
              imageAlt: "Featured Edit",
            },
            {
              id: `panel-${stamp}-2`,
              heading: "New Arrivals",
              ctaLabel: "Shop",
              ctaHref: "/collections/all",
              imageSrc: "/images/silver-jewellery-edit.jpg",
              imageAlt: "New Arrivals",
            },
          ],
        };
        break;
      case "showcase-grid":
        slug = `home-custom-grid-${stamp}`;
        defaultPayload = {
          heading: label,
          description: "Curated silver pieces for every moment.",
          items: [
            {
              id: `item-${stamp}-1`,
              slug: `edit-${stamp}-1`,
              label: "Featured Card",
              href: "/collections/all",
              imageSrc: "/images/hero-silver.jpg",
              imageAlt: "Featured Card",
            },
          ],
        };
        break;
      case "product-shelf":
        slug = `home-custom-shelf-${stamp}`;
        defaultPayload = {
          heading: label,
          ctaLabel: "Shop All",
          ctaHref: "/collections/all",
          productIds: [],
          categorySlug: "",
          limit: 4,
          autoFill: true,
          offset: 0,
        };
        break;
      case "categories":
        if (!layoutSections.some((s) => s.slug === "home-categories")) {
          slug = "home-categories";
          useExisting = Boolean(blocks.find((b) => b.slug === "home-categories"));
        } else {
          slug = `home-custom-categories-${stamp}`;
        }
        defaultPayload = {
          heading: label.toUpperCase(),
          items: [
            {
              id: `cat-${stamp}-1`,
              slug: "jewellery",
              label: "JEWELLERY",
              imageSrc: "/images/categories/jewellery.jpg",
              imageAlt: "Jewellery",
              href: "/categories/jewellery",
              subcategories: [],
            },
          ],
        };
        break;
      case "gender":
        slug = "home-gender";
        useExisting = Boolean(blocks.find((b) => b.slug === "home-gender"));
        defaultPayload = {
          heading: label,
          description: "Perfect jewellery for Women, Men, Kids",
          items: [],
        };
        break;
      case "occasion":
        slug = "home-occasion";
        useExisting = Boolean(blocks.find((b) => b.slug === "home-occasion"));
        defaultPayload = {
          heading: label,
          description: "Find silver jewellery for every occasion.",
          items: [],
        };
        break;
    }

    if (!useExisting) {
      const ok = await upsertBlock(slug, sectionType, label, defaultPayload, true);
      if (!ok) return;
    }

    const entry: HomeLayoutSectionEntry = {
      id: `sec-${stamp}`,
      kind: newSectionKind,
      slug,
      label,
      visible: true,
    };
    const nextLayout = [...layoutSections, entry];
    const saved = await saveLayout(nextLayout, `Added "${label}" to homepage!`);
    if (saved) {
      setShowAddSection(false);
      setNewSectionLabel("");
      setSelectedSectionId(entry.id);
      await load({ keepSectionId: entry.id });
    }
  }

  async function handleResetDefaultLayout() {
    if (!window.confirm("Restore the default 8-section homepage order? Your text and image edits inside each section will stay safe.")) {
      return;
    }
    await saveLayout(DEFAULT_HOME_LAYOUT, "Homepage layout reset to default 8 sections.");
  }

  async function handleSaveCurrent() {
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      if (tab === "homepage") {
        const chrome = resolveChromeDefaults(selectedSectionId);
        if (chrome) {
          const existing = blocks.find((b) => b.slug === chrome.slug);
          const ok = await upsertBlock(
            chrome.slug,
            existing?.sectionType ?? "EDITORIAL_STORY",
            draftTitle.trim() || chrome.title,
            draftPayload,
            draftPublished
          );
          if (!ok) return;
          setIsDirty(false);
          setMsg(`Saved "${draftTitle || chrome.title}" — live on Storefront!`);
          await load({ keepSectionId: selectedSectionId });
          return;
        }

        const sec = layoutSections.find((s) => s.id === selectedSectionId);
        if (!sec) return;
        const existing = blocks.find((b) => b.slug === sec.slug);
        const defaultSectionType: CmsSectionType =
          sec.kind === "hero" || sec.kind === "feature-banner" ? "HERO_BANNER" : "EDITORIAL_STORY";

        const isCategorySection = sec.kind === "categories" || sec.slug === "home-categories";
        const payloadToSave =
          isCategorySection && Array.isArray(draftPayload.items)
            ? {
                ...draftPayload,
                items: (draftPayload.items as Array<Record<string, unknown>>).map((item) => ({
                  ...item,
                  subcategories: getCategorySubcategories(item),
                })),
              }
            : draftPayload;

        const ok = await upsertBlock(
          sec.slug,
          existing?.sectionType ?? defaultSectionType,
          draftTitle.trim() || sec.label,
          payloadToSave,
          draftPublished
        );
        if (!ok) return;

        if (draftTitle.trim() && draftTitle.trim() !== sec.label && sec.slug !== "home-merchandising") {
          const updatedLayout = layoutSections.map((s) =>
            s.id === sec.id ? { ...s, label: draftTitle.trim() } : s
          );
          await upsertBlock(
            "home-layout",
            "EDITORIAL_STORY",
            "Homepage Layout & Section Order",
            { sections: updatedLayout },
            true
          );
        }
        setIsDirty(false);
        setMsg(`Saved "${draftTitle || sec.label}" — live Storefront updated!`);
        await load({ keepSectionId: sec.id });
      } else if (selectedStaticSlug === SITE_CONTACT_SLUG) {
        const normalized = normalizeSiteContactPayload(draftPayload);
        const ok = await upsertBlock(
          SITE_CONTACT_SLUG,
          "POLICY_PAGE",
          "Showroom & Grievance Contact Card",
          normalized,
          true
        );
        if (!ok) return;
        setIsDirty(false);
        setMsg("Saved Showroom & Grievance Contact Card — live across all static pages!");
        await load({ keepStaticSlug: SITE_CONTACT_SLUG, activeTab: "static-pages" });
      } else {
        const staticList = buildStaticPageList(blocks);
        const entry = staticList.find((p) => p.slug === selectedStaticSlug);
        if (!entry) return;
        const normalized = normalizeStaticPagePayload(
          draftPayload,
          entry.definition,
          entry.sectionType
        );
        const cleanedPayload = {
          ...normalized,
          sections: normalized.sections.map((s) => ({
            ...s,
            paragraphs: s.paragraphs.map((l) => l.trim()).filter((l) => l.length > 0),
            bullets: s.bullets.map((l) => l.trim()).filter((l) => l.length > 0),
          })),
        };
        const ok = await upsertBlock(
          entry.slug,
          entry.sectionType,
          draftTitle.trim() || entry.title,
          cleanedPayload as unknown as Record<string, unknown>,
          draftPublished
        );
        if (!ok) return;
        setIsDirty(false);
        setMsg(`Saved "${draftTitle.trim() || entry.title}" — live at ${entry.routePath}!`);
        await load({ keepStaticSlug: entry.slug, activeTab: "static-pages" });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateStaticPage() {
    setErr("");
    setMsg("");
    const rawSlug = slugifyId(newPageSlug || newPageTitle, "");
    if (!rawSlug) {
      setErr("Please enter a valid page title or URL slug (letters, numbers, hyphens).");
      return;
    }
    const existingBuiltIn = getBuiltInStaticPage(rawSlug);
    const dbSlug = existingBuiltIn
      ? existingBuiltIn.slug
      : rawSlug.startsWith("policy-")
        ? rawSlug
        : `policy-${rawSlug}`;

    if (blocks.some((b) => b.slug === dbSlug) || existingBuiltIn) {
      setErr(`A static page with slug "${dbSlug}" already exists. Select it from the list to edit.`);
      return;
    }

    const title = newPageTitle.trim() || rawSlug;
    const defaultEyebrow =
      newPageType === "POLICY_PAGE"
        ? "Policy"
        : newPageType === "PURITY_GUIDE"
          ? "Guide"
          : "Information";
    const starterPayload = normalizeStaticPagePayload(
      {
        eyebrow: defaultEyebrow,
        subtitle: `Details and guidelines for ${title}.`,
        lastUpdated: "December 2026",
        heroImageSrc: "",
        heroImageAlt: "",
        body: "",
        showContactCard: true,
        sections: [
          {
            heading: "Overview",
            paragraphs: [""],
            bullets: [],
            imageSrc: "",
            imageAlt: "",
          },
        ],
      },
      undefined,
      newPageType
    );

    const ok = await upsertBlock(
      dbSlug,
      newPageType,
      title,
      starterPayload as unknown as Record<string, unknown>,
      true
    );
    if (!ok) return;
    setShowAddStaticPage(false);
    setNewPageSlug("");
    setNewPageTitle("");
    setMsg(`Created static page "${title}" — live at ${getStaticPageRoutePath(dbSlug)}!`);
    await load({ keepStaticSlug: dbSlug, activeTab: "static-pages" });
  }

  async function handleDeleteStaticPage(entry: StaticPageEntry) {
    if (entry.isBuiltIn && !entry.isSavedInDb) {
      return;
    }
    const confirmMsg = entry.isBuiltIn
      ? `Reset "${entry.title}" back to its default content? Your custom edits in D1 will be removed.`
      : `Permanently delete static page "${entry.title}" (${entry.routePath})?`;
    if (!window.confirm(confirmMsg)) return;
    setErr("");
    setMsg("");
    const res = await fetch(`/admin/api/admin/content/blocks/${encodeURIComponent(entry.slug)}`, {
      method: "DELETE",
    });
    const body = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      setErr(body.error?.message ?? "Failed to delete static page.");
      return;
    }
    setMsg(
      entry.isBuiltIn
        ? `Reset "${entry.title}" back to its built-in default content.`
        : `Deleted static page "${entry.title}".`
    );
    await load({
      keepStaticSlug: entry.isBuiltIn ? entry.slug : "about",
      activeTab: "static-pages",
    });
  }

  function setField(key: string, val: unknown) {
    setIsDirty(true);
    setDraftPayload((prev) => ({ ...prev, [key]: val }));
  }

  function updateArrayItem(arrayKey: string, idx: number, field: string, val: unknown) {
    setIsDirty(true);
    setDraftPayload((prev) => {
      const arr = Array.isArray(prev[arrayKey])
        ? [...(prev[arrayKey] as Array<Record<string, unknown>>)]
        : [];
      arr[idx] = { ...(arr[idx] ?? {}), [field]: val };
      return { ...prev, [arrayKey]: arr };
    });
  }

  function addCardItem(arrayKey: string, isPanel: boolean, includeSubcategories: boolean) {
    setIsDirty(true);
    const stamp = Date.now();
    const newItem: Record<string, unknown> = isPanel
      ? {
          id: `panel-${stamp}`,
          heading: "New Panel",
          ctaLabel: "Shop",
          ctaHref: "/collections/all",
          imageSrc: "/images/hero-silver.jpg",
          imageAlt: "New Panel",
        }
      : {
          id: `card-${stamp}`,
          slug: `card-${stamp}`,
          label: "New Card",
          href: "/collections/all",
          imageSrc: "/images/hero-silver.jpg",
          imageAlt: "New Card",
          ...(includeSubcategories ? { subcategories: [] } : {}),
        };
    setDraftPayload((prev) => {
      const arr = Array.isArray(prev[arrayKey]) ? [...(prev[arrayKey] as unknown[])] : [];
      return { ...prev, [arrayKey]: [...arr, newItem] };
    });
  }

  function removeArrayItem(arrayKey: string, idx: number) {
    setIsDirty(true);
    setDraftPayload((prev) => {
      const arr = Array.isArray(prev[arrayKey]) ? [...(prev[arrayKey] as unknown[])] : [];
      arr.splice(idx, 1);
      return { ...prev, [arrayKey]: arr };
    });
  }

  function reorderArrayItem(arrayKey: string, idx: number, delta: -1 | 1) {
    setIsDirty(true);
    setDraftPayload((prev) => {
      const arr = Array.isArray(prev[arrayKey]) ? [...(prev[arrayKey] as unknown[])] : [];
      return { ...prev, [arrayKey]: moveItem(arr, idx, delta) };
    });
  }

  const staticPages = buildStaticPageList(blocks);
  const brandStaticPages = staticPages.filter((p) => p.group === "brand");
  const policyStaticPages = staticPages.filter((p) => p.group === "policy");
  const customStaticPages = staticPages.filter((p) => p.group === "custom");

  const activeChrome =
    tab === "homepage" ? resolveChromeDefaults(selectedSectionId) : null;
  const activeSection =
    tab === "homepage" && !activeChrome
      ? layoutSections.find((s) => s.id === selectedSectionId)
      : undefined;
  const isEditingSiteContact =
    tab === "static-pages" && selectedStaticSlug === SITE_CONTACT_SLUG;
  const siteContactBlock = blocks.find((b) => b.slug === SITE_CONTACT_SLUG);
  const activeStaticPage =
    tab === "static-pages" && !isEditingSiteContact
      ? staticPages.find((p) => p.slug === selectedStaticSlug) ?? staticPages[0]
      : undefined;
  const activeBlock =
    tab === "homepage"
      ? blocks.find((b) => b.slug === (activeChrome?.slug ?? activeSection?.slug))
      : isEditingSiteContact
        ? siteContactBlock
        : activeStaticPage?.block;

  async function persistShelfChange(
    nextPayload: Record<string, unknown>,
    successMsg: string
  ): Promise<void> {
    setDraftPayload(nextPayload);
    const targetSlug = activeSection?.slug ?? activeBlock?.slug;
    if (!targetSlug) return;
    const existing = blocks.find((b) => b.slug === targetSlug);
    setSaving(true);
    setErr("");
    try {
      const ok = await upsertBlock(
        targetSlug,
        existing?.sectionType ?? "EDITORIAL_STORY",
        existing?.title ?? (draftTitle.trim() || activeSection?.label || targetSlug),
        nextPayload,
        existing?.isPublished ?? draftPublished
      );
      if (!ok) return;
      setBlocks((prev) => {
        const exists = prev.some((b) => b.slug === targetSlug);
        if (!exists) return prev;
        return prev.map((b) =>
          b.slug === targetSlug
            ? { ...b, payload: structuredClone(nextPayload), updatedAt: new Date().toISOString() }
            : b
        );
      });
      setIsDirty(false);
      setMsg(successMsg);
    } finally {
      setSaving(false);
    }
  }

  function renderShelfFields(shelfKey?: HomeProductShelfKey) {
    const keys = getShelfFieldKeys(shelfKey);
    const defaultLimit = shelfKey === "explore" ? 16 : 4;
    const rawIds = draftPayload[keys.productIds];
    const pinnedIds: string[] = Array.isArray(rawIds)
      ? rawIds.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      : [];
    const limitVal =
      Number.isFinite(Number(draftPayload[keys.limit])) && Number(draftPayload[keys.limit]) > 0
        ? Math.min(24, Math.floor(Number(draftPayload[keys.limit])))
        : defaultLimit;
    const autoFill = draftPayload[keys.autoFill] !== false;
    const categorySlug =
      typeof draftPayload[keys.categorySlug] === "string"
        ? (draftPayload[keys.categorySlug] as string)
        : "";

    const byId = new Map<string, ShelfProductSummary>();
    for (const p of catalogueProducts) byId.set(p.id, p);

    const pinnedSet = new Set(pinnedIds);
    const q = shelfSearch.trim().toLowerCase();
    const pickerMatches = catalogueProducts.filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.variants.some((v) => v.skuCode.toLowerCase().includes(q))
    );

    const addProduct = (productId: string) => {
      if (pinnedSet.has(productId)) return;
      const nextPayload = { ...draftPayload, [keys.productIds]: [...pinnedIds, productId] };
      void persistShelfChange(nextPayload, "Product added to shelf & published live to Storefront!");
    };

    const removeProduct = (productId: string) => {
      const nextPayload = {
        ...draftPayload,
        [keys.productIds]: pinnedIds.filter((id) => id !== productId),
      };
      void persistShelfChange(nextPayload, "Product removed from shelf & published live to Storefront!");
    };

    const moveProduct = (idx: number, delta: -1 | 1) => {
      const nextIds = moveItem(pinnedIds, idx, delta);
      if (nextIds === pinnedIds) return;
      const nextPayload = { ...draftPayload, [keys.productIds]: nextIds };
      void persistShelfChange(nextPayload, "Shelf order updated & published live to Storefront!");
    };

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* Basic Heading & CTA */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 10,
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Heading</span>
            <input
              value={typeof draftPayload[keys.heading] === "string" ? (draftPayload[keys.heading] as string) : ""}
              onChange={(e) => setField(keys.heading, e.target.value)}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Button Label</span>
            <input
              value={typeof draftPayload[keys.ctaLabel] === "string" ? (draftPayload[keys.ctaLabel] as string) : ""}
              onChange={(e) => setField(keys.ctaLabel, e.target.value)}
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Button Link</span>
            <input
              value={typeof draftPayload[keys.ctaHref] === "string" ? (draftPayload[keys.ctaHref] as string) : ""}
              onChange={(e) => setField(keys.ctaHref, e.target.value)}
              className="admin-input"
            />
          </label>
        </div>

        {/* Display Rules */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 10,
            alignItems: "end",
          }}
        >
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Max Products on Homepage</span>
            <input
              type="number"
              min={1}
              max={24}
              value={limitVal}
              onChange={(e) =>
                setField(keys.limit, Math.max(1, Math.min(24, Number(e.target.value) || 1)))
              }
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Auto-fill Category Filter (optional)</span>
            <select
              value={categorySlug}
              onChange={(e) => {
                const nextPayload = { ...draftPayload, [keys.categorySlug]: e.target.value };
                void persistShelfChange(nextPayload, "Category filter updated live on Storefront!");
              }}
              className="admin-input"
            >
              <option value="">All active products</option>
              {catalogueCategories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </label>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              fontSize: 12.5,
              paddingBottom: 9,
            }}
          >
            <input
              type="checkbox"
              checked={autoFill}
              onChange={(e) => {
                const nextPayload = { ...draftPayload, [keys.autoFill]: e.target.checked };
                void persistShelfChange(
                  nextPayload,
                  e.target.checked
                    ? "Auto-fill enabled live on Storefront."
                    : "Auto-fill disabled — showing ONLY pinned products on Storefront!"
                );
              }}
            />
            <span>Auto-fill remaining slots</span>
          </label>
        </div>

        {/* Pinned Products Visual Grid */}
        <div
          style={{
            borderTop: "1px solid var(--admin-border)",
            paddingTop: 14,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
            <strong style={{ fontSize: 12.5, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--admin-ink-muted)" }}>
              Pinned Products in This Shelf ({pinnedIds.length} / {limitVal})
            </strong>
            <span style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
              {autoFill
                ? "Remaining slots auto-fill with latest active products."
                : "Showing ONLY pinned products below."}
            </span>
          </div>

          {pinnedIds.length === 0 ? (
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
              No products pinned yet. Add products below — or tick this section directly when creating/editing a product in <strong>Products</strong>.
            </p>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                gap: 10,
              }}
            >
              {pinnedIds.map((pid, idx) => {
                const p = byId.get(pid);
                if (!p) {
                  return (
                    <div
                      key={pid}
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        border: "1px solid var(--admin-danger-border)",
                        background: "var(--admin-danger-bg)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        fontSize: 12,
                      }}
                    >
                      <span>Deleted product ({pid.slice(0, 12)})</span>
                      <button
                        type="button"
                        className="admin-btn-outline"
                        style={{ height: 26, fontSize: 11 }}
                        onClick={() => removeProduct(pid)}
                      >
                        Remove
                      </button>
                    </div>
                  );
                }

                const thumb = resolveAdminMediaPreviewUrl(p.thumbnailR2Key);
                return (
                  <div
                    key={pid}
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
                            width: 52,
                            height: 60,
                            objectFit: "cover",
                            borderRadius: 6,
                            border: "1px solid var(--admin-border)",
                            background: "#eaecef",
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 52,
                            height: 60,
                            borderRadius: 6,
                            border: "1px solid var(--admin-border)",
                            background: "#eaecef",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 10,
                            color: "var(--admin-ink-subtle)",
                            flexShrink: 0,
                          }}
                        >
                          No Photo
                        </div>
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
                          {idx + 1}. {p.title}
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 500, marginTop: 2 }}>
                          {formatInrPaise(p.indicativePricePaise)}
                        </div>
                        <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 4 }}>
                          {p.status !== "ACTIVE" ? (
                            <span className="admin-badge admin-badge-warn">
                              {p.status} (hidden)
                            </span>
                          ) : null}
                          {!p.inStock ? (
                            <span className="admin-badge admin-badge-danger">
                              Out of stock
                            </span>
                          ) : (
                            <span className="admin-badge admin-badge-ok">
                              {p.onlineAvailableQty} in stock
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 4 }}>
                      <button
                        type="button"
                        disabled={idx === 0}
                        className="admin-btn-outline"
                        style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                        onClick={() => moveProduct(idx, -1)}
                      >
                        ↑ Up
                      </button>
                      <button
                        type="button"
                        disabled={idx === pinnedIds.length - 1}
                        className="admin-btn-outline"
                        style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                        onClick={() => moveProduct(idx, 1)}
                      >
                        ↓ Down
                      </button>
                      <button
                        type="button"
                        className="admin-btn-outline"
                        style={{
                          height: 26,
                          padding: "0 8px",
                          fontSize: 11,
                          marginLeft: "auto",
                          color: "var(--admin-danger-ink)",
                        }}
                        onClick={() => removeProduct(pid)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Add Product Picker */}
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
            <strong style={{ fontSize: 12.5 }}>+ Add Products from Catalogue</strong>
            <input
              placeholder="Search products by title, slug, or SKU..."
              value={shelfSearch}
              onChange={(e) => setShelfSearch(e.target.value)}
              className="admin-input"
              style={{ maxWidth: 280, height: 32, fontSize: 12 }}
            />
          </div>

          <div
            style={{
              maxHeight: 260,
              overflowY: "auto",
              border: "1px solid var(--admin-border)",
              borderRadius: 8,
              background: "#fff",
            }}
          >
            {pickerMatches.length === 0 ? (
              <p style={{ margin: 0, padding: 14, fontSize: 12.5, color: "var(--admin-ink-subtle)" }}>
                No matching products found.
              </p>
            ) : (
              pickerMatches.map((p) => {
                const already = pinnedSet.has(p.id);
                const thumb = resolveAdminMediaPreviewUrl(p.thumbnailR2Key);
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
                        {formatInrPaise(p.indicativePricePaise)} · {p.purity} · {p.status}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={already}
                      className={already ? "admin-btn-outline" : "admin-btn-primary"}
                      style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
                      onClick={() => addProduct(p.id)}
                    >
                      {already ? "Added" : "+ Add"}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  }

  function renderFooterColumnsEditor() {
    const rawCols = Array.isArray(draftPayload.columns)
      ? (draftPayload.columns as Array<Record<string, unknown>>)
      : [];

    const setCols = (next: Array<Record<string, unknown>>) => {
      setField("columns", next);
    };

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <strong style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-muted)" }}>
            Footer Navigation Columns ({rawCols.length})
          </strong>
          <button
            type="button"
            className="admin-btn-secondary"
            style={{ height: 30, padding: "0 10px", fontSize: 12 }}
            onClick={() =>
              setCols([
                ...rawCols,
                {
                  id: `col-${Date.now()}`,
                  heading: "New Column",
                  links: [{ label: "Shop All", href: "/collections/all" }],
                },
              ])
            }
          >
            + Add Column
          </button>
        </div>

        {rawCols.map((col, cIdx) => {
          const links = Array.isArray(col.links)
            ? (col.links as Array<Record<string, unknown>>)
            : [];
          return (
            <div
              key={typeof col.id === "string" ? col.id : cIdx}
              style={{
                padding: 14,
                borderRadius: 8,
                background: "#fafafa",
                border: "1px solid var(--admin-border)",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  value={typeof col.heading === "string" ? col.heading : ""}
                  placeholder="Column heading"
                  onChange={(e) => {
                    const next = [...rawCols];
                    next[cIdx] = { ...col, heading: e.target.value };
                    setCols(next);
                  }}
                  className="admin-input"
                  style={{ flex: 1, fontWeight: 600 }}
                />
                <button
                  type="button"
                  disabled={cIdx === 0}
                  className="admin-btn-secondary"
                  style={{ height: 32, padding: "0 8px", fontSize: 11 }}
                  onClick={() => setCols(moveItem(rawCols, cIdx, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={cIdx === rawCols.length - 1}
                  className="admin-btn-secondary"
                  style={{ height: 32, padding: "0 8px", fontSize: 11 }}
                  onClick={() => setCols(moveItem(rawCols, cIdx, 1))}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="admin-btn-secondary"
                  style={{ height: 32, padding: "0 10px", fontSize: 11, color: "var(--admin-danger-ink)" }}
                  onClick={() => setCols(rawCols.filter((_, i) => i !== cIdx))}
                >
                  Delete Column
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {links.map((lnk, lIdx) => (
                  <div
                    key={lIdx}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr auto auto auto",
                      gap: 6,
                      alignItems: "center",
                    }}
                  >
                    <input
                      value={typeof lnk.label === "string" ? lnk.label : ""}
                      placeholder="Link label"
                      onChange={(e) => {
                        const nextLinks = [...links];
                        nextLinks[lIdx] = { ...lnk, label: e.target.value };
                        const next = [...rawCols];
                        next[cIdx] = { ...col, links: nextLinks };
                        setCols(next);
                      }}
                      className="admin-input"
                      style={{ height: 32, fontSize: 12 }}
                    />
                    <input
                      value={typeof lnk.href === "string" ? lnk.href : ""}
                      placeholder="/path"
                      onChange={(e) => {
                        const nextLinks = [...links];
                        nextLinks[lIdx] = { ...lnk, href: e.target.value };
                        const next = [...rawCols];
                        next[cIdx] = { ...col, links: nextLinks };
                        setCols(next);
                      }}
                      className="admin-input"
                      style={{ height: 32, fontSize: 12 }}
                    />
                    <button
                      type="button"
                      disabled={lIdx === 0}
                      className="admin-btn-secondary"
                      style={{ height: 32, padding: "0 7px", fontSize: 11 }}
                      onClick={() => {
                        const next = [...rawCols];
                        next[cIdx] = { ...col, links: moveItem(links, lIdx, -1) };
                        setCols(next);
                      }}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={lIdx === links.length - 1}
                      className="admin-btn-secondary"
                      style={{ height: 32, padding: "0 7px", fontSize: 11 }}
                      onClick={() => {
                        const next = [...rawCols];
                        next[cIdx] = { ...col, links: moveItem(links, lIdx, 1) };
                        setCols(next);
                      }}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      style={{ height: 32, padding: "0 9px", fontSize: 12, color: "var(--admin-danger-ink)" }}
                      onClick={() => {
                        const next = [...rawCols];
                        next[cIdx] = { ...col, links: links.filter((_, i) => i !== lIdx) };
                        setCols(next);
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="admin-btn-secondary"
                  style={{ width: "fit-content", height: 28, padding: "0 10px", fontSize: 11.5 }}
                  onClick={() => {
                    const next = [...rawCols];
                    next[cIdx] = {
                      ...col,
                      links: [...links, { label: "New Link", href: "/collections/all" }],
                    };
                    setCols(next);
                  }}
                >
                  + Add Link
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  function renderPayloadFields() {
    if (activeSection?.kind === "product-shelf") {
      return renderShelfFields(
        activeSection.slug === "home-merchandising" ? activeSection.shelfKey : undefined
      );
    }

    const isFooter =
      activeChrome?.slug === "site-footer" || activeBlock?.slug === "site-footer";
    const isCategories = activeSection?.kind === "categories" || activeBlock?.slug === "home-categories";

    return (
      <>
        {Object.entries(draftPayload).map(([key, value]) => {
          if (key === "columns" && isFooter) {
            return <div key={key}>{renderFooterColumnsEditor()}</div>;
          }
          if (key === "sections" && activeBlock?.slug === "home-layout") {
            return (
              <p key={key} style={{ margin: 0, fontSize: 12.5, color: "var(--admin-ink-subtle)" }}>
                Use the <strong>Homepage Builder</strong> tab to add, delete, hide, and reorder homepage sections visually.
              </p>
            );
          }

          if (typeof value === "string") {
            const isLong = key === "body" || key === "description" || value.length > 95;
            if (isImageFieldKey(key)) {
              return (
                <ImageInput
                  key={key}
                  label={FIELD_LABELS[key] ?? key}
                  value={value}
                  purpose="COLLECTION_HERO"
                  tip="Upload an image from your device (JPEG, PNG, WebP, AVIF) or paste a path / URL / R2 key."
                  onChange={(v) => setField(key, v)}
                  onUploaded={() =>
                    setMsg("Image uploaded to R2. Click 'Save & Publish Live' to apply.")
                  }
                />
              );
            }
            return (
              <div key={key} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={{ fontSize: 12, fontWeight: 500 }}>{FIELD_LABELS[key] ?? key}</label>
                {isLong ? (
                  <textarea
                    rows={3}
                    value={value}
                    onChange={(e) => setField(key, e.target.value)}
                    className="admin-input"
                    style={{ height: "auto", padding: 10 }}
                  />
                ) : (
                  <input
                    value={value}
                    onChange={(e) => setField(key, e.target.value)}
                    className="admin-input"
                  />
                )}
              </div>
            );
          }

          if (typeof value === "number") {
            return (
              <label key={key} style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>{FIELD_LABELS[key] ?? key}</span>
                <input
                  type="number"
                  value={value}
                  onChange={(e) => setField(key, Number(e.target.value) || 0)}
                  className="admin-input"
                />
              </label>
            );
          }

          if (typeof value === "boolean") {
            return (
              <label key={key} style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={value}
                  onChange={(e) => setField(key, e.target.checked)}
                />
                <span>{FIELD_LABELS[key] ?? key}</span>
              </label>
            );
          }

          if (Array.isArray(value)) {
            const isPanel = key === "panels";
            const isPolicySections = key === "sections" && activeBlock?.slug !== "home-layout";
            const isCards = isPanel || key === "items";

            return (
              <div key={key} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-muted)" }}>
                    {key} ({value.length})
                  </div>
                  {isCards ? (
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      style={{ height: 30, padding: "0 10px", fontSize: 12 }}
                      onClick={() => addCardItem(key, isPanel, isCategories)}
                    >
                      + Add {isPanel ? "Panel" : "Card"}
                    </button>
                  ) : null}
                  {isPolicySections ? (
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      style={{ height: 30, padding: "0 10px", fontSize: 12 }}
                      onClick={() =>
                        setField(key, [
                          ...value,
                          { heading: "New Subsection", paragraphs: [""], bullets: [] },
                        ])
                      }
                    >
                      + Add Subsection
                    </button>
                  ) : null}
                </div>

                {value.map((item, idx) => {
                  if (typeof item === "string") {
                    return (
                      <div key={idx} style={{ display: "flex", gap: 8 }}>
                        <input
                          value={item}
                          onChange={(e) => {
                            const copy = [...value];
                            copy[idx] = e.target.value;
                            setField(key, copy);
                          }}
                          className="admin-input"
                          style={{ flex: 1 }}
                        />
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          onClick={() => removeArrayItem(key, idx)}
                        >
                          Remove
                        </button>
                      </div>
                    );
                  }

                  const obj = (item ?? {}) as Record<string, unknown>;
                  if (isPolicySections) {
                    const paragraphs = Array.isArray(obj.paragraphs) ? (obj.paragraphs as string[]) : [];
                    const bullets = Array.isArray(obj.bullets) ? (obj.bullets as string[]) : [];
                    return (
                      <div key={idx} style={{ padding: 14, borderRadius: 8, background: "#fafafa", border: "1px solid var(--admin-border)", display: "flex", flexDirection: "column", gap: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong style={{ fontSize: 12 }}>Subsection #{idx + 1}</strong>
                          <button type="button" className="admin-btn-secondary" style={{ height: 26, padding: "0 8px", fontSize: 11 }} onClick={() => removeArrayItem(key, idx)}>
                            Delete
                          </button>
                        </div>
                        <input
                          value={typeof obj.heading === "string" ? obj.heading : ""}
                          onChange={(e) => updateArrayItem(key, idx, "heading", e.target.value)}
                          placeholder="Heading"
                          className="admin-input"
                        />
                        <textarea
                          rows={2}
                          value={paragraphs.join("\n")}
                          onChange={(e) =>
                            updateArrayItem(
                              key,
                              idx,
                              "paragraphs",
                              e.target.value.split("\n")
                            )
                          }
                          placeholder="Paragraphs (one per line)"
                          className="admin-input"
                          style={{ height: "auto", padding: 8 }}
                        />
                        <textarea
                          rows={4}
                          value={bullets.join("\n")}
                          onChange={(e) =>
                            updateArrayItem(
                              key,
                              idx,
                              "bullets",
                              e.target.value.split("\n")
                            )
                          }
                          placeholder="Bullet points (one per line, optional)"
                          className="admin-input"
                          style={{ height: "auto", padding: 8, lineHeight: 1.5, resize: "vertical" }}
                        />
                      </div>
                    );
                  }

                  const subcategories = isCategories ? getCategorySubcategories(obj) : null;

                  return (
                    <div
                      key={typeof obj.id === "string" ? obj.id : idx}
                      style={{
                        padding: 14,
                        borderRadius: 8,
                        background: "#fafafa",
                        border: "1px solid var(--admin-border)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 600 }}>
                          #{idx + 1} · {String(obj.label ?? obj.heading ?? "Card")}
                        </span>
                        <div style={{ display: "flex", gap: 4 }}>
                          <button
                            type="button"
                            disabled={idx === 0}
                            className="admin-btn-secondary"
                            style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                            onClick={() => reorderArrayItem(key, idx, -1)}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={idx === value.length - 1}
                            className="admin-btn-secondary"
                            style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                            onClick={() => reorderArrayItem(key, idx, 1)}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            style={{ height: 26, padding: "0 8px", fontSize: 11, color: "var(--admin-danger-ink)" }}
                            onClick={() => removeArrayItem(key, idx)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
                        {Object.entries(obj).map(([fKey, fVal]) => {
                          if (typeof fVal !== "string" || fKey === "id" || fKey === "slug" || isImageFieldKey(fKey)) {
                            return null;
                          }
                          return (
                            <label key={fKey} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                              <span style={{ fontSize: 11.5, color: "var(--admin-ink-muted)" }}>
                                {FIELD_LABELS[fKey] ?? fKey}
                              </span>
                              <input
                                value={fVal}
                                onChange={(e) => updateArrayItem(key, idx, fKey, e.target.value)}
                                className="admin-input"
                              />
                            </label>
                          );
                        })}
                      </div>

                      {typeof obj.imageSrc === "string" ? (
                        <ImageInput
                          compact
                          label="Card Image"
                          value={obj.imageSrc}
                          purpose="COLLECTION_HERO"
                          onChange={(v) => updateArrayItem(key, idx, "imageSrc", v)}
                          onUploaded={() =>
                            setMsg("Card image uploaded to R2. Click 'Save & Publish Live' to apply.")
                          }
                        />
                      ) : null}

                      {isCategories && subcategories ? (
                        <div style={{ marginTop: 6, paddingTop: 10, borderTop: "1px dashed var(--admin-border)", display: "flex", flexDirection: "column", gap: 8 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: 11.5, fontWeight: 600, color: "var(--admin-ink-muted)" }}>
                              Subcategories ({subcategories.length})
                            </span>
                            <button
                              type="button"
                              className="admin-btn-secondary"
                              style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                              onClick={() => {
                                const nextSubs = [
                                  ...subcategories,
                                  {
                                    id: `sub-${Date.now()}`,
                                    label: "New Subcategory",
                                    href: "/categories/all",
                                    imageSrc: "/images/hero-silver.jpg",
                                    imageAlt: "New Subcategory",
                                  },
                                ];
                                updateArrayItem(key, idx, "subcategories", nextSubs);
                              }}
                            >
                              + Add Subcategory
                            </button>
                          </div>

                          {subcategories.map((sub, sIdx) => (
                            <div
                              key={typeof sub.id === "string" ? sub.id : sIdx}
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: 8,
                                background: "#fff",
                                padding: 10,
                                borderRadius: 6,
                                border: "1px solid var(--admin-border)",
                              }}
                            >
                              <div
                                style={{
                                  display: "grid",
                                  gridTemplateColumns: "1fr 1fr auto auto auto",
                                  gap: 6,
                                  alignItems: "center",
                                }}
                              >
                                <input
                                  value={String(sub.label ?? "")}
                                  placeholder="Label"
                                  onChange={(e) => {
                                    const nextSubs = [...subcategories];
                                    nextSubs[sIdx] = { ...sub, label: e.target.value, imageAlt: e.target.value };
                                    updateArrayItem(key, idx, "subcategories", nextSubs);
                                  }}
                                  className="admin-input"
                                  style={{ height: 32, fontSize: 12 }}
                                />
                                <input
                                  value={String(sub.href ?? "")}
                                  placeholder="/categories/..."
                                  onChange={(e) => {
                                    const nextSubs = [...subcategories];
                                    nextSubs[sIdx] = { ...sub, href: e.target.value };
                                    updateArrayItem(key, idx, "subcategories", nextSubs);
                                  }}
                                  className="admin-input"
                                  style={{ height: 32, fontSize: 12 }}
                                />
                                <button
                                  type="button"
                                  disabled={sIdx === 0}
                                  className="admin-btn-secondary"
                                  style={{ height: 32, padding: "0 8px", fontSize: 11 }}
                                  onClick={() =>
                                    updateArrayItem(key, idx, "subcategories", moveItem(subcategories, sIdx, -1))
                                  }
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  disabled={sIdx === subcategories.length - 1}
                                  className="admin-btn-secondary"
                                  style={{ height: 32, padding: "0 8px", fontSize: 11 }}
                                  onClick={() =>
                                    updateArrayItem(key, idx, "subcategories", moveItem(subcategories, sIdx, 1))
                                  }
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn-secondary"
                                  style={{ height: 32, padding: "0 10px", fontSize: 12, color: "var(--admin-danger-ink)" }}
                                  onClick={() => {
                                    const nextSubs = subcategories.filter((_, i) => i !== sIdx);
                                    updateArrayItem(key, idx, "subcategories", nextSubs);
                                  }}
                                >
                                  ×
                                </button>
                              </div>
                              <ImageInput
                                compact
                                label="Subcategory Image"
                                value={String(sub.imageSrc ?? "")}
                                purpose="COLLECTION_HERO"
                                onChange={(val) => {
                                  const nextSubs = [...subcategories];
                                  nextSubs[sIdx] = { ...sub, imageSrc: val };
                                  updateArrayItem(key, idx, "subcategories", nextSubs);
                                }}
                                onUploaded={() =>
                                  setMsg("Subcategory image uploaded to R2. Click 'Save & Publish Live' to apply.")
                                }
                              />
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            );
          }

          return null;
        })}
      </>
    );
  }

  function renderStaticPageFields() {
    const eyebrow = typeof draftPayload.eyebrow === "string" ? draftPayload.eyebrow : "";
    const subtitle = typeof draftPayload.subtitle === "string" ? draftPayload.subtitle : "";
    const lastUpdated = typeof draftPayload.lastUpdated === "string" ? draftPayload.lastUpdated : "";
    const heroImageSrc = typeof draftPayload.heroImageSrc === "string" ? draftPayload.heroImageSrc : "";
    const heroImageAlt = typeof draftPayload.heroImageAlt === "string" ? draftPayload.heroImageAlt : "";
    const body = typeof draftPayload.body === "string" ? draftPayload.body : "";
    const showContactCard = draftPayload.showContactCard !== false;
    const rawSections = Array.isArray(draftPayload.sections)
      ? (draftPayload.sections as Array<Record<string, unknown>>)
      : [];
    const sections: StaticPageSubsectionDraft[] = rawSections.map((obj) => ({
      heading: typeof obj.heading === "string" ? obj.heading : "",
      paragraphs: Array.isArray(obj.paragraphs)
        ? obj.paragraphs.filter((x): x is string => typeof x === "string")
        : [],
      bullets: Array.isArray(obj.bullets)
        ? obj.bullets.filter((x): x is string => typeof x === "string")
        : [],
      imageSrc: typeof obj.imageSrc === "string" ? obj.imageSrc : "",
      imageAlt: typeof obj.imageAlt === "string" ? obj.imageAlt : "",
    }));

    const updateSections = (next: StaticPageSubsectionDraft[]) => {
      setIsDirty(true);
      setDraftPayload((prev) => ({ ...prev, sections: next }));
    };

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Page Title (H1)</span>
            <input
              value={draftTitle}
              onChange={(e) => {
                setIsDirty(true);
                setDraftTitle(e.target.value);
              }}
              placeholder="e.g. Shipping & Delivery Policy"
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Eyebrow Label</span>
            <input
              value={eyebrow}
              onChange={(e) => setField("eyebrow", e.target.value)}
              placeholder="e.g. Policy, Guide, Shri Gaajanmaa Silver"
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Last Updated</span>
            <input
              value={lastUpdated}
              onChange={(e) => setField("lastUpdated", e.target.value)}
              placeholder="e.g. December 2026"
              className="admin-input"
            />
          </label>
        </div>

        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
          <span style={{ fontWeight: 500 }}>Subtitle</span>
          <input
            value={subtitle}
            onChange={(e) => setField("subtitle", e.target.value)}
            placeholder="Short summary shown beneath the page title"
            className="admin-input"
          />
        </label>

        <div
          style={{
            padding: 14,
            borderRadius: 8,
            background: "#fafafa",
            border: "1px solid var(--admin-border)",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <ImageInput
            label="Header / Banner Image (optional — Path or Upload from Device)"
            value={heroImageSrc}
            purpose="COLLECTION_HERO"
            placeholder="/images/... or paste URL / upload file"
            tip="Optional wide banner image shown below the page heading. Leave empty for a text-only policy page."
            onChange={(v) => setField("heroImageSrc", v)}
            onUploaded={() =>
              setMsg("Banner image uploaded to R2. Click 'Save & Publish Live' to apply.")
            }
          />
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Banner Image Alt Text</span>
            <input
              value={heroImageAlt}
              onChange={(e) => setField("heroImageAlt", e.target.value)}
              placeholder="Describe the banner image for accessibility"
              className="admin-input"
            />
          </label>
        </div>

        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
          <span style={{ fontWeight: 500 }}>Intro / Body Text (one paragraph per line)</span>
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setField("body", e.target.value)}
            placeholder="Opening paragraph(s) displayed at the top of this page"
            className="admin-input"
            style={{ height: "auto", padding: 10, lineHeight: 1.5 }}
          />
        </label>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={showContactCard}
                onChange={(e) => setField("showContactCard", e.target.checked)}
              />
              <span>Show Showroom & Grievance Contact Card at bottom of page</span>
            </label>
            <button
              type="button"
              className="admin-btn-outline"
              style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
              onClick={() => selectSiteContactCard()}
            >
              Edit Shared Contact Card →
            </button>
          </div>
          <span style={{ fontSize: 11.5, color: "var(--admin-ink-subtle)" }}>
            This bottom contact card is shared across all static pages (About, Guides, and Policies).
          </span>
        </div>

        {/* Subsections Editor */}
        <div
          style={{
            borderTop: "1px solid var(--admin-border)",
            paddingTop: 14,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <strong
              style={{
                fontSize: 12,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                color: "var(--admin-ink-muted)",
              }}
            >
              Page Subsections ({sections.length})
            </strong>
            <button
              type="button"
              className="admin-btn-secondary"
              style={{ height: 30, padding: "0 12px", fontSize: 12 }}
              onClick={() =>
                updateSections([
                  ...sections,
                  { heading: "New Subsection", paragraphs: [""], bullets: [], imageSrc: "", imageAlt: "" },
                ])
              }
            >
              + Add Subsection
            </button>
          </div>

          {sections.length === 0 ? (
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
              No subsections yet. Click <strong>+ Add Subsection</strong> to add headings, paragraphs, bullet points, or images.
            </p>
          ) : null}

          {sections.map((sub, idx) => (
            <div
              key={idx}
              style={{
                padding: 14,
                borderRadius: 8,
                background: "#fafafa",
                border: "1px solid var(--admin-border)",
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                  Subsection #{idx + 1}{sub.heading ? ` · ${sub.heading}` : ""}
                </span>
                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    disabled={idx === 0}
                    className="admin-btn-secondary"
                    style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                    onClick={() => updateSections(moveItem(sections, idx, -1))}
                  >
                    ↑ Up
                  </button>
                  <button
                    type="button"
                    disabled={idx === sections.length - 1}
                    className="admin-btn-secondary"
                    style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                    onClick={() => updateSections(moveItem(sections, idx, 1))}
                  >
                    ↓ Down
                  </button>
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    style={{ height: 26, padding: "0 8px", fontSize: 11, color: "var(--admin-danger-ink)" }}
                    onClick={() => updateSections(sections.filter((_, i) => i !== idx))}
                  >
                    Delete
                  </button>
                </div>
              </div>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Subsection Heading (H2)</span>
                <input
                  value={sub.heading}
                  onChange={(e) => {
                    const next = [...sections];
                    next[idx] = { ...sub, heading: e.target.value };
                    updateSections(next);
                  }}
                  placeholder="e.g. Dispatch & Delivery Timelines"
                  className="admin-input"
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Paragraphs (one per line)</span>
                <textarea
                  rows={4}
                  value={sub.paragraphs.join("\n")}
                  onChange={(e) => {
                    const next = [...sections];
                    next[idx] = { ...sub, paragraphs: e.target.value.split("\n") };
                    updateSections(next);
                  }}
                  placeholder="Write one paragraph per line"
                  className="admin-input"
                  style={{ height: "auto", padding: 8, lineHeight: 1.5, resize: "vertical" }}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                <span style={{ fontWeight: 500 }}>Bullet Points (one per line, optional)</span>
                <textarea
                  rows={4}
                  value={sub.bullets.join("\n")}
                  onChange={(e) => {
                    const next = [...sections];
                    next[idx] = {
                      ...sub,
                      bullets: e.target.value.split("\n"),
                    };
                    updateSections(next);
                  }}
                  placeholder="One bullet point per line"
                  className="admin-input"
                  style={{ height: "auto", padding: 8, lineHeight: 1.5, resize: "vertical" }}
                />
              </label>

              <div
                style={{
                  paddingTop: 8,
                  borderTop: "1px dashed var(--admin-border)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <ImageInput
                  compact
                  label="Subsection Image (optional — Path or Upload from Device)"
                  value={sub.imageSrc}
                  purpose="COLLECTION_HERO"
                  onChange={(val) => {
                    const next = [...sections];
                    next[idx] = { ...sub, imageSrc: val };
                    updateSections(next);
                  }}
                  onUploaded={() =>
                    setMsg("Subsection image uploaded to R2. Click 'Save & Publish Live' to apply.")
                  }
                />
                <label style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11.5, color: "var(--admin-ink-muted)" }}>
                  <span>Subsection Image Alt Text</span>
                  <input
                    value={sub.imageAlt}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx] = { ...sub, imageAlt: e.target.value };
                      updateSections(next);
                    }}
                    placeholder="Describe the image (optional)"
                    className="admin-input"
                    style={{ height: 32, fontSize: 12 }}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  function renderSiteContactFields() {
    const val = (key: string) =>
      typeof draftPayload[key] === "string" ? (draftPayload[key] as string) : "";

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
          <span style={{ fontWeight: 500 }}>Card Heading</span>
          <input
            value={val("heading")}
            onChange={(e) => setField("heading", e.target.value)}
            placeholder="Shri Gaajanmaa Silver — Showroom & Grievance Contact"
            className="admin-input"
          />
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Legal / Trade Name</span>
            <input
              value={val("tradeName")}
              onChange={(e) => setField("tradeName", e.target.value)}
              placeholder="Shri Gaajanmaa Silver"
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Trade Subtitle</span>
            <input
              value={val("tradeSubtitle")}
              onChange={(e) => setField("tradeSubtitle", e.target.value)}
              placeholder="Exclusive Silver Showroom (Wholesale & Retail)"
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Proprietor / Grievance Officer</span>
            <input
              value={val("proprietor")}
              onChange={(e) => setField("proprietor", e.target.value)}
              placeholder="Manveer Singh Dewal"
              className="admin-input"
            />
          </label>
        </div>

        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
          <span style={{ fontWeight: 500 }}>Showroom Address (one line per row)</span>
          <textarea
            rows={3}
            value={val("address")}
            onChange={(e) => setField("address", e.target.value)}
            placeholder="# 10-168, Beside Kumar Shirts, Main Road,"
            className="admin-input"
            style={{ height: "auto", padding: 10, lineHeight: 1.5 }}
          />
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Primary Cell Phone</span>
            <input
              value={val("cellPhone")}
              onChange={(e) => setField("cellPhone", e.target.value)}
              placeholder="+91 93814 27180"
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Alternate Phone</span>
            <input
              value={val("altPhone")}
              onChange={(e) => setField("altPhone", e.target.value)}
              placeholder="+91 91826 31432"
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Shop Phone</span>
            <input
              value={val("shopPhone")}
              onChange={(e) => setField("shopPhone", e.target.value)}
              placeholder="+91 76010 52297"
              className="admin-input"
            />
          </label>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Support Email</span>
            <input
              value={val("email")}
              onChange={(e) => setField("email", e.target.value)}
              placeholder="care@shrigaajanmaasilver.com"
              className="admin-input"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
            <span style={{ fontWeight: 500 }}>Social Handle</span>
            <input
              value={val("social")}
              onChange={(e) => setField("social", e.target.value)}
              placeholder="Instagram: @shreegajanmasilverpalace054"
              className="admin-input"
            />
          </label>
        </div>
      </div>
    );
  }

  function renderStaticPageSidebarItem(entry: StaticPageEntry) {
    const active = entry.slug === activeStaticPage?.slug;
    const statusLabel = !entry.isSavedInDb
      ? "Default"
      : entry.isPublished
        ? "Published"
        : "Draft";
    return (
      <button
        key={entry.slug}
        type="button"
        onClick={() => selectStaticPage(entry)}
        style={{
          textAlign: "left",
          padding: "10px 12px",
          borderRadius: 8,
          border: `1px solid ${active ? "#0b0c10" : "transparent"}`,
          cursor: "pointer",
          background: active ? "#0b0c10" : "transparent",
          color: active ? "#ffffff" : "#18181b",
          display: "flex",
          flexDirection: "column",
          gap: 3,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: active ? 600 : 500, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {entry.title}
          </span>
          <span
            style={{
              fontSize: 10,
              padding: "2px 6px",
              borderRadius: 4,
              flexShrink: 0,
              background: active
                ? "rgba(255,255,255,0.16)"
                : statusLabel === "Published"
                  ? "#ecfdf5"
                  : statusLabel === "Draft"
                    ? "#fef3c7"
                    : "#f4f4f5",
              color: active
                ? "#ffffff"
                : statusLabel === "Published"
                  ? "#065f46"
                  : statusLabel === "Draft"
                    ? "#92400e"
                    : "#52525b",
            }}
          >
            {statusLabel}
          </span>
        </div>
        <div style={{ fontSize: 11, opacity: 0.72 }}>{entry.routePath}</div>
      </button>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 24, fontWeight: 600 }}>Storefront Content & Page Builder</h1>
        <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
          Manage your entire storefront in two places — <strong>Home Page</strong> sections and <strong>Static Pages</strong> — with Path or Local Device image uploads on every image.
        </p>
      </div>

      <InfoBar
        title="Full Live Storefront Sync (Zero Paid APIs)"
        description="Every change writes straight to your Cloudflare D1 database and purges the edge cache instantly. Uploaded images go directly to your R2 bucket. Zero third-party SaaS or paid APIs required."
        affects={["Home Page Sections", "Header & Footer", "Static Pages", "R2 Media Uploads"]}
      />

      {/* Prominent 2-Tab Segmented Bar: Home Page | Static Pages */}
      <div
        role="tablist"
        aria-label="Storefront content areas"
        style={{
          display: "inline-flex",
          gap: 6,
          padding: 5,
          borderRadius: 10,
          background: "#f4f4f5",
          border: "1px solid var(--admin-border)",
          width: "fit-content",
          flexWrap: "wrap",
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "homepage"}
          onClick={() => {
            setTab("homepage");
            setMsg("");
            setErr("");
            const chrome = resolveChromeDefaults(selectedSectionId);
            if (chrome) {
              syncDraftFromBlock(
                blocks.find((b) => b.slug === chrome.slug),
                chrome.title,
                chrome.payload
              );
              return;
            }
            const sec = layoutSections.find((s) => s.id === selectedSectionId) ?? layoutSections[0];
            if (sec) {
              setSelectedSectionId(sec.id);
              syncDraftFromBlock(blocks.find((b) => b.slug === sec.slug), sec.label);
            }
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "9px 18px",
            borderRadius: 7,
            border: 0,
            cursor: "pointer",
            fontSize: 13.5,
            fontWeight: 600,
            background: tab === "homepage" ? "#0b0c10" : "transparent",
            color: tab === "homepage" ? "#ffffff" : "#3f3f46",
            boxShadow: tab === "homepage" ? "0 1px 2px rgba(0,0,0,0.12)" : "none",
          }}
        >
          <span>Home Page</span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              padding: "2px 7px",
              borderRadius: 999,
              background: tab === "homepage" ? "rgba(255,255,255,0.18)" : "#e4e4e7",
              color: tab === "homepage" ? "#ffffff" : "#52525b",
            }}
          >
            {layoutSections.length} sections
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === "static-pages"}
          onClick={() => {
            setTab("static-pages");
            setMsg("");
            setErr("");
            const entry = staticPages.find((p) => p.slug === selectedStaticSlug) ?? staticPages[0];
            if (entry) {
              setSelectedStaticSlug(entry.slug);
              syncDraftFromStaticPage(entry);
            }
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "9px 18px",
            borderRadius: 7,
            border: 0,
            cursor: "pointer",
            fontSize: 13.5,
            fontWeight: 600,
            background: tab === "static-pages" ? "#0b0c10" : "transparent",
            color: tab === "static-pages" ? "#ffffff" : "#3f3f46",
            boxShadow: tab === "static-pages" ? "0 1px 2px rgba(0,0,0,0.12)" : "none",
          }}
        >
          <span>Static Pages</span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              padding: "2px 7px",
              borderRadius: 999,
              background: tab === "static-pages" ? "rgba(255,255,255,0.18)" : "#e4e4e7",
              color: tab === "static-pages" ? "#ffffff" : "#52525b",
            }}
          >
            {staticPages.length} pages
          </span>
        </button>
      </div>

      {msg ? <p style={{ margin: 0, padding: "10px 12px", borderRadius: 6, background: "#ecfdf5", border: "1px solid #a7f3d0", color: "var(--admin-success-ink)", fontSize: 13 }}>{msg}</p> : null}
      {err ? <p role="alert" style={{ margin: 0, padding: "10px 12px", borderRadius: 6, background: "var(--admin-danger-bg)", border: "1px solid var(--admin-danger-border)", color: "var(--admin-danger-ink)", fontSize: 13 }}>{err}</p> : null}

      {tab === "homepage" ? (
        <>
          {/* Announcement Bar Quick Card */}
          <div className="admin-card" style={{ padding: 16, display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, paddingBottom: 8 }}>
              <input
                type="checkbox"
                checked={annEnabled}
                onChange={(e) => setAnnEnabled(e.target.checked)}
              />
              Top Announcement Bar
            </label>
            <label style={{ flex: 2, minWidth: 220, display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
              <span>Announcement Text</span>
              <input
                value={annText}
                onChange={(e) => setAnnText(e.target.value)}
                placeholder="BIS Hallmarked 925 & 999 Silver · Insured Pan-India Delivery"
                className="admin-input"
              />
            </label>
            <label style={{ flex: 1, minWidth: 160, display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
              <span>Link (optional)</span>
              <input
                value={annHref}
                onChange={(e) => setAnnHref(e.target.value)}
                placeholder="/collections/all"
                className="admin-input"
              />
            </label>
            <button
              type="button"
              disabled={savingAnn}
              className="admin-btn-primary"
              onClick={() => void saveAnnouncementBar()}
            >
              {savingAnn ? "Saving..." : "Save Bar"}
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 18, alignItems: "start" }}>
            {/* Ordered Homepage Sections List */}
            <div className="admin-card" style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-subtle)" }}>
                Global Site Chrome
              </div>
              <button
                type="button"
                onClick={() => selectChromeSection(CHROME_HEADER_ID)}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: `1px solid ${selectedSectionId === CHROME_HEADER_ID ? "#0b0c10" : "var(--admin-border)"}`,
                  background: selectedSectionId === CHROME_HEADER_ID ? "#0b0c10" : "#fafafa",
                  color: selectedSectionId === CHROME_HEADER_ID ? "#fff" : "#18181b",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Header Bar</span>
                  <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: selectedSectionId === CHROME_HEADER_ID ? "rgba(255,255,255,0.16)" : "#e4e4e7", color: selectedSectionId === CHROME_HEADER_ID ? "#fff" : "#3f3f46" }}>
                    Top Nav
                  </span>
                </div>
                <div style={{ fontSize: 10.5, opacity: 0.72, marginTop: 2 }}>
                  Search placeholder & icon visibility · site-header
                </div>
              </button>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-muted)" }}>
                  Homepage Sections
                </span>
                <button
                  type="button"
                  className="admin-btn-primary"
                  style={{ height: 30, padding: "0 10px", fontSize: 12 }}
                  onClick={() => setShowAddSection((v) => !v)}
                >
                  + Add Section
                </button>
              </div>

              {showAddSection ? (
                <div style={{ padding: 12, borderRadius: 8, background: "#fafafa", border: "1px solid var(--admin-border)", display: "flex", flexDirection: "column", gap: 8 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11.5 }}>
                    <span>Section Type</span>
                    <select
                      value={newSectionKind}
                      onChange={(e) => setNewSectionKind(e.target.value as HomeSectionKind)}
                      className="admin-input"
                    >
                      <option value="feature-banner">Feature Banner</option>
                      <option value="editorial-split">Editorial Split Cards</option>
                      <option value="showcase-grid">Card Showcase Grid</option>
                      <option value="product-shelf">Product Shelf</option>
                      <option value="categories">Shop by Category</option>
                      <option value="gender">Shop by Gender</option>
                      <option value="occasion">Shop by Occasion</option>
                      <option value="hero">Hero Banner</option>
                    </select>
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11.5 }}>
                    <span>Section Title</span>
                    <input
                      value={newSectionLabel}
                      onChange={(e) => setNewSectionLabel(e.target.value)}
                      placeholder="e.g. Festive Silver Edit"
                      className="admin-input"
                    />
                  </label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button type="button" disabled={savingLayout} className="admin-btn-primary" style={{ height: 32, fontSize: 12 }} onClick={() => void handleAddSection()}>
                      Add to Homepage
                    </button>
                    <button type="button" className="admin-btn-secondary" style={{ height: 32, fontSize: 12 }} onClick={() => setShowAddSection(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}

              {layoutSections.map((sec, idx) => {
                const active = sec.id === selectedSectionId;
                return (
                  <div
                    key={sec.id}
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      border: `1px solid ${active ? "#0b0c10" : "var(--admin-border)"}`,
                      background: active ? "#0b0c10" : sec.visible ? "#fff" : "#f4f4f5",
                      color: active ? "#fff" : "#18181b",
                      opacity: sec.visible || active ? 1 : 0.72,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => selectHomepageSection(sec)}
                      style={{
                        background: "transparent",
                        border: 0,
                        padding: 0,
                        textAlign: "left",
                        cursor: "pointer",
                        color: "inherit",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: 600 }}>
                          {idx + 1}. {sec.label}
                        </span>
                        <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: active ? "rgba(255,255,255,0.16)" : "#f4f4f5", color: active ? "#fff" : "#52525b" }}>
                          {KIND_LABELS[sec.kind]}
                        </span>
                      </div>
                      <div style={{ fontSize: 10.5, opacity: 0.72, marginTop: 2 }}>
                        {sec.visible ? "Visible on homepage" : "Hidden"} · {sec.slug}
                      </div>
                    </button>

                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        disabled={idx === 0 || savingLayout}
                        onClick={() => void handleReorderSection(idx, -1)}
                        style={{ padding: "3px 7px", fontSize: 11, borderRadius: 4, border: "1px solid rgba(128,128,128,0.35)", background: "transparent", color: "inherit", cursor: "pointer" }}
                      >
                        ↑ Up
                      </button>
                      <button
                        type="button"
                        disabled={idx === layoutSections.length - 1 || savingLayout}
                        onClick={() => void handleReorderSection(idx, 1)}
                        style={{ padding: "3px 7px", fontSize: 11, borderRadius: 4, border: "1px solid rgba(128,128,128,0.35)", background: "transparent", color: "inherit", cursor: "pointer" }}
                      >
                        ↓ Down
                      </button>
                      <button
                        type="button"
                        disabled={savingLayout}
                        onClick={() => void handleToggleSectionVisibility(idx)}
                        style={{ padding: "3px 7px", fontSize: 11, borderRadius: 4, border: "1px solid rgba(128,128,128,0.35)", background: "transparent", color: "inherit", cursor: "pointer" }}
                      >
                        {sec.visible ? "Hide" : "Show"}
                      </button>
                      <button
                        type="button"
                        disabled={savingLayout}
                        onClick={() => void handleDeleteSection(idx)}
                        style={{ padding: "3px 7px", fontSize: 11, borderRadius: 4, border: "1px solid rgba(220,38,38,0.45)", background: "transparent", color: active ? "#fca5a5" : "#b91c1c", cursor: "pointer", marginLeft: "auto" }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                disabled={savingLayout}
                className="admin-btn-secondary"
                style={{ marginTop: 4, fontSize: 12 }}
                onClick={() => void handleResetDefaultLayout()}
              >
                Reset Default Layout
              </button>

              <button
                type="button"
                onClick={() => selectChromeSection(CHROME_FOOTER_ID)}
                style={{
                  marginTop: 6,
                  padding: 10,
                  borderRadius: 8,
                  border: `1px solid ${selectedSectionId === CHROME_FOOTER_ID ? "#0b0c10" : "var(--admin-border)"}`,
                  background: selectedSectionId === CHROME_FOOTER_ID ? "#0b0c10" : "#fafafa",
                  color: selectedSectionId === CHROME_FOOTER_ID ? "#fff" : "#18181b",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>Site Footer</span>
                  <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: selectedSectionId === CHROME_FOOTER_ID ? "rgba(255,255,255,0.16)" : "#e4e4e7", color: selectedSectionId === CHROME_FOOTER_ID ? "#fff" : "#3f3f46" }}>
                    Footer
                  </span>
                </div>
                <div style={{ fontSize: 10.5, opacity: 0.72, marginTop: 2 }}>
                  Brand note, columns & links · site-footer
                </div>
              </button>
            </div>

            {/* Right-hand Section Editor */}
            {activeChrome || activeSection ? (
              <div className="admin-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
                <div
                  style={{
                    position: "sticky",
                    top: 0,
                    zIndex: 10,
                    background: "#fff",
                    padding: "4px 0 12px",
                    borderBottom: "1px solid var(--admin-border)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ minWidth: 0, flex: "1 1 200px" }}>
                    <h2 style={{ margin: "0 0 3px", fontSize: 18, fontWeight: 600 }}>
                      {activeChrome ? activeChrome.title : activeSection!.label}
                    </h2>
                    <p style={{ margin: 0, fontSize: 12, color: "var(--admin-ink-subtle)" }}>
                      {SECTION_DESCRIPTIONS[activeChrome?.slug ?? activeSection!.slug] ??
                        `Custom ${KIND_LABELS[activeSection!.kind]} section (${activeSection!.slug}).`}
                    </p>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    {isDirty ? (
                      <span className="admin-badge admin-badge-warn">Unsaved changes</span>
                    ) : null}
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12 }}>
                      <input
                        type="checkbox"
                        checked={draftPublished}
                        onChange={(e) => {
                          setIsDirty(true);
                          setDraftPublished(e.target.checked);
                        }}
                      />
                      Published
                    </label>
                    <a
                      href={getStorefrontBaseUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="admin-btn-outline"
                      style={{ height: 34, padding: "0 10px", fontSize: 12, display: "inline-flex", alignItems: "center", textDecoration: "none" }}
                    >
                      Open Storefront ↗
                    </a>
                    <button
                      type="button"
                      disabled={saving}
                      className="admin-btn-primary"
                      style={{ height: 34, padding: "0 14px", fontSize: 12.5 }}
                      onClick={() => void handleSaveCurrent()}
                    >
                      {saving ? "Publishing..." : "Save & Publish Live"}
                    </button>
                  </div>
                </div>

                {activeSection && activeSection.slug !== "home-merchandising" ? (
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                    <span style={{ fontWeight: 500 }}>Section Label (in Admin & Storefront title fallback)</span>
                    <input
                      value={draftTitle}
                      onChange={(e) => {
                        setIsDirty(true);
                        setDraftTitle(e.target.value);
                      }}
                      className="admin-input"
                    />
                  </label>
                ) : null}

                {renderPayloadFields()}

                <div style={{ display: "flex", gap: 10, alignItems: "center", paddingTop: 6 }}>
                  <button
                    type="button"
                    disabled={saving}
                    className="admin-btn-primary"
                    onClick={() => void handleSaveCurrent()}
                  >
                    {saving ? "Publishing..." : "Save & Publish Live"}
                  </button>
                  {isDirty ? (
                    <span style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>
                      Remember to save your text edits.
                    </span>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="admin-card" style={{ padding: 28, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
                Select a homepage section on the left or click <strong>+ Add Section</strong>.
              </div>
            )}
          </div>
        </>
      ) : (
        /* Static Pages Tab */
        <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 18, alignItems: "start" }}>
          <div className="admin-card" style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-muted)" }}>
                Static Pages
              </span>
              <button
                type="button"
                className="admin-btn-primary"
                style={{ height: 30, padding: "0 10px", fontSize: 12 }}
                onClick={() => setShowAddStaticPage((v) => !v)}
              >
                + Add Static Page
              </button>
            </div>

            {showAddStaticPage ? (
              <div style={{ padding: 12, borderRadius: 8, background: "#fafafa", border: "1px solid var(--admin-border)", display: "flex", flexDirection: "column", gap: 8 }}>
                <label style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 500 }}>Page Title</span>
                  <input
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="e.g. Warranty & Repair Policy"
                    className="admin-input"
                  />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 500 }}>URL Slug (optional)</span>
                  <input
                    value={newPageSlug}
                    onChange={(e) => setNewPageSlug(e.target.value)}
                    placeholder="auto from title (e.g. warranty-policy)"
                    className="admin-input"
                  />
                  <span style={{ fontSize: 10.5, color: "var(--admin-ink-subtle)" }}>
                    Live URL: /policies/{(slugifyId(newPageSlug || newPageTitle, "your-page")).replace(/^policy-/, "")}
                  </span>
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 500 }}>Page Type</span>
                  <select
                    value={newPageType}
                    onChange={(e) => setNewPageType(e.target.value as CmsSectionType)}
                    className="admin-input"
                  >
                    {SECTION_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="admin-btn-primary"
                    style={{ height: 32, fontSize: 12 }}
                    onClick={() => void handleCreateStaticPage()}
                  >
                    Create Page
                  </button>
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    style={{ height: 32, fontSize: 12 }}
                    onClick={() => setShowAddStaticPage(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>
              <div style={{ fontSize: 10.5, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-subtle)", padding: "4px 6px 2px" }}>
                Shared Contact Card
              </div>
              <button
                type="button"
                onClick={() => selectSiteContactCard()}
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: `1px solid ${isEditingSiteContact ? "#0b0c10" : "var(--admin-border)"}`,
                  cursor: "pointer",
                  background: isEditingSiteContact ? "#0b0c10" : "#fafafa",
                  color: isEditingSiteContact ? "#ffffff" : "#18181b",
                  display: "flex",
                  flexDirection: "column",
                  gap: 3,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    Showroom & Grievance Contact
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      padding: "2px 6px",
                      borderRadius: 4,
                      background: isEditingSiteContact ? "rgba(255,255,255,0.16)" : "#e4e4e7",
                      color: isEditingSiteContact ? "#ffffff" : "#3f3f46",
                      flexShrink: 0,
                    }}
                  >
                    Shared
                  </span>
                </div>
                <div style={{ fontSize: 11, opacity: 0.72 }}>
                  Bottom card on all static pages · site-contact
                </div>
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4, paddingTop: 8, borderTop: "1px solid var(--admin-border)" }}>
              <div style={{ fontSize: 10.5, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-subtle)", padding: "4px 6px 2px" }}>
                Brand & Guides ({brandStaticPages.length})
              </div>
              {brandStaticPages.map(renderStaticPageSidebarItem)}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4, paddingTop: 8, borderTop: "1px solid var(--admin-border)" }}>
              <div style={{ fontSize: 10.5, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-subtle)", padding: "4px 6px 2px" }}>
                Policies & Legal ({policyStaticPages.length})
              </div>
              {policyStaticPages.map(renderStaticPageSidebarItem)}
            </div>

            {customStaticPages.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4, paddingTop: 8, borderTop: "1px solid var(--admin-border)" }}>
                <div style={{ fontSize: 10.5, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--admin-ink-subtle)", padding: "4px 6px 2px" }}>
                  Custom Static Pages ({customStaticPages.length})
                </div>
                {customStaticPages.map(renderStaticPageSidebarItem)}
              </div>
            ) : null}
          </div>

          {isEditingSiteContact ? (
            <div className="admin-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
              <div
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 10,
                  background: "#fff",
                  padding: "4px 0 12px",
                  borderBottom: "1px solid var(--admin-border)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ minWidth: 0, flex: "1 1 200px" }}>
                  <h2 style={{ margin: "0 0 3px", fontSize: 18, fontWeight: 600 }}>
                    Showroom & Grievance Contact Card
                  </h2>
                  <p style={{ margin: 0, fontSize: 12, color: "var(--admin-ink-subtle)" }}>
                    Shared bottom contact card shown on About, Silver Guide, Jewellery Care, and all Policy pages.
                  </p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {isDirty ? (
                    <span className="admin-badge admin-badge-warn">Unsaved changes</span>
                  ) : null}
                  <a
                    href={`${getStorefrontBaseUrl() === "/" ? "" : getStorefrontBaseUrl()}/about`}
                    target="_blank"
                    rel="noreferrer"
                    className="admin-btn-outline"
                    style={{ height: 34, padding: "0 10px", fontSize: 12, display: "inline-flex", alignItems: "center", textDecoration: "none" }}
                  >
                    Open /about ↗
                  </a>
                  {siteContactBlock ? (
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      style={{ height: 34, padding: "0 10px", fontSize: 12, color: "var(--admin-danger-ink)" }}
                      onClick={() =>
                        void handleDeleteStaticPage({
                          slug: SITE_CONTACT_SLUG,
                          routePath: "/about",
                          title: "Showroom & Grievance Contact Card",
                          group: "brand",
                          sectionType: "POLICY_PAGE",
                          description: "Shared contact card",
                          isBuiltIn: true,
                          isSavedInDb: true,
                          isPublished: true,
                          block: siteContactBlock,
                        })
                      }
                    >
                      Reset Default
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={saving}
                    className="admin-btn-primary"
                    style={{ height: 34, padding: "0 14px", fontSize: 12.5 }}
                    onClick={() => void handleSaveCurrent()}
                  >
                    {saving ? "Publishing..." : "Save & Publish Live"}
                  </button>
                </div>
              </div>

              {renderSiteContactFields()}

              <div style={{ display: "flex", gap: 10, alignItems: "center", paddingTop: 6 }}>
                <button
                  type="button"
                  disabled={saving}
                  className="admin-btn-primary"
                  onClick={() => void handleSaveCurrent()}
                >
                  {saving ? "Publishing..." : "Save & Publish Live"}
                </button>
                {isDirty ? (
                  <span style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>
                    Remember to save your edits.
                  </span>
                ) : null}
              </div>
            </div>
          ) : activeStaticPage ? (
            <div className="admin-card" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
              <div
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 10,
                  background: "#fff",
                  padding: "4px 0 12px",
                  borderBottom: "1px solid var(--admin-border)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ minWidth: 0, flex: "1 1 200px" }}>
                  <h2 style={{ margin: "0 0 3px", fontSize: 18, fontWeight: 600 }}>
                    {activeStaticPage.title}
                  </h2>
                  <p style={{ margin: 0, fontSize: 12, color: "var(--admin-ink-subtle)" }}>
                    {activeStaticPage.description} · Live path: <strong>{activeStaticPage.routePath}</strong>
                  </p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {isDirty ? (
                    <span className="admin-badge admin-badge-warn">Unsaved changes</span>
                  ) : null}
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={draftPublished}
                      onChange={(e) => {
                        setIsDirty(true);
                        setDraftPublished(e.target.checked);
                      }}
                    />
                    Published
                  </label>
                  <a
                    href={`${getStorefrontBaseUrl() === "/" ? "" : getStorefrontBaseUrl()}${activeStaticPage.routePath}`}
                    target="_blank"
                    rel="noreferrer"
                    className="admin-btn-outline"
                    style={{ height: 34, padding: "0 10px", fontSize: 12, display: "inline-flex", alignItems: "center", textDecoration: "none" }}
                  >
                    Open Page ↗
                  </a>
                  {!activeStaticPage.isBuiltIn || activeStaticPage.isSavedInDb ? (
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      style={{ height: 34, padding: "0 10px", fontSize: 12, color: "var(--admin-danger-ink)" }}
                      onClick={() => void handleDeleteStaticPage(activeStaticPage)}
                    >
                      {activeStaticPage.isBuiltIn ? "Reset Default" : "Delete Page"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={saving}
                    className="admin-btn-primary"
                    style={{ height: 34, padding: "0 14px", fontSize: 12.5 }}
                    onClick={() => void handleSaveCurrent()}
                  >
                    {saving ? "Publishing..." : "Save & Publish Live"}
                  </button>
                </div>
              </div>

              {renderStaticPageFields()}

              <div style={{ display: "flex", gap: 10, alignItems: "center", paddingTop: 6 }}>
                <button
                  type="button"
                  disabled={saving}
                  className="admin-btn-primary"
                  onClick={() => void handleSaveCurrent()}
                >
                  {saving ? "Publishing..." : "Save & Publish Live"}
                </button>
                {isDirty ? (
                  <span style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>
                    Remember to save your edits.
                  </span>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="admin-card" style={{ padding: 28, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
              Select a static page on the left or click <strong>+ Add Static Page</strong>.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
