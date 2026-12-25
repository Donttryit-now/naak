import type {
  CmsBlock,
  HomeLayoutSectionEntry,
  HomeProductShelfKey,
  HomeSectionKind,
  ShelfBlockUpdatePayload,
  ShelfDescriptor,
} from "./types";

export const DEFAULT_HOME_LAYOUT: HomeLayoutSectionEntry[] = [
  { id: "sec-hero", kind: "hero", slug: "home-hero", label: "Hero Banner", visible: true },
  { id: "sec-categories", kind: "categories", slug: "home-categories", label: "Shop by Category", visible: true },
  { id: "sec-best-sellers", kind: "product-shelf", slug: "home-merchandising", shelfKey: "bestSellers", label: "Best Sellers", visible: true },
  { id: "sec-editorial-split", kind: "editorial-split", slug: "home-editorial-split", label: "Editorial Split Showcase", visible: true },
  { id: "sec-new-arrivals", kind: "product-shelf", slug: "home-merchandising", shelfKey: "newArrivals", label: "New Arrivals", visible: true },
  { id: "sec-gender", kind: "gender", slug: "home-gender", label: "Shop by Gender", visible: true },
  { id: "sec-occasion", kind: "occasion", slug: "home-occasion", label: "Shop by Occasion", visible: true },
  { id: "sec-explore", kind: "product-shelf", slug: "home-merchandising", shelfKey: "explore", label: "Explore Collection", visible: true },
];

const VALID_KINDS = new Set<HomeSectionKind>([
  "hero",
  "feature-banner",
  "editorial-split",
  "categories",
  "gender",
  "occasion",
  "showcase-grid",
  "product-shelf",
]);

function readStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is string => typeof item === "string" && item.trim().length > 0
  );
}

export function parseHomeLayoutSections(
  block: CmsBlock | undefined
): HomeLayoutSectionEntry[] {
  if (!block) return DEFAULT_HOME_LAYOUT;
  const raw = block.payload?.sections;
  if (!Array.isArray(raw)) return DEFAULT_HOME_LAYOUT;
  const result: HomeLayoutSectionEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id.trim() : "";
    const slug = typeof obj.slug === "string" ? obj.slug.trim() : "";
    const kind = obj.kind as HomeSectionKind;
    if (!id || !slug || !VALID_KINDS.has(kind)) continue;
    const label =
      typeof obj.label === "string" && obj.label.trim() ? obj.label.trim() : slug;
    const shelfKey: HomeProductShelfKey | undefined =
      obj.shelfKey === "bestSellers" ||
      obj.shelfKey === "newArrivals" ||
      obj.shelfKey === "explore"
        ? obj.shelfKey
        : undefined;
    result.push({
      id,
      kind,
      slug,
      label,
      visible: obj.visible !== false,
      ...(shelfKey ? { shelfKey } : {}),
    });
  }
  return result;
}

export function getShelfFieldKeys(shelfKey?: HomeProductShelfKey): {
  heading: string;
  ctaLabel: string;
  ctaHref: string;
  productIds: string;
  limit: string;
  autoFill: string;
  categorySlug: string;
} {
  if (shelfKey) {
    return {
      heading: `${shelfKey}Heading`,
      ctaLabel: `${shelfKey}CtaLabel`,
      ctaHref: `${shelfKey}CtaHref`,
      productIds: `${shelfKey}ProductIds`,
      limit: `${shelfKey}Limit`,
      autoFill: `${shelfKey}AutoFill`,
      categorySlug: `${shelfKey}CategorySlug`,
    };
  }
  return {
    heading: "heading",
    ctaLabel: "ctaLabel",
    ctaHref: "ctaHref",
    productIds: "productIds",
    limit: "limit",
    autoFill: "autoFill",
    categorySlug: "categorySlug",
  };
}

export function extractProductShelves(blocks: CmsBlock[]): ShelfDescriptor[] {
  const layoutBlock = blocks.find((b) => b.slug === "home-layout");
  const sections = parseHomeLayoutSections(layoutBlock);
  const bySlug = new Map<string, CmsBlock>();
  for (const b of blocks) {
    bySlug.set(b.slug, b);
  }

  const shelves: ShelfDescriptor[] = [];
  for (const sec of sections) {
    if (sec.kind !== "product-shelf") continue;
    const block = bySlug.get(sec.slug);
    const payload = block?.payload ?? {};
    const keys = getShelfFieldKeys(sec.shelfKey);
    const defaultLimit = sec.shelfKey === "explore" ? 16 : 4;
    const rawLimit = Number(payload[keys.limit]);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(24, Math.floor(rawLimit))
        : defaultLimit;

    shelves.push({
      sectionId: sec.id,
      label: sec.label,
      slug: sec.slug,
      ...(sec.shelfKey ? { shelfKey: sec.shelfKey } : {}),
      productIds: readStringArray(payload[keys.productIds]),
      limit,
      autoFill: payload[keys.autoFill] !== false,
      categorySlug:
        typeof payload[keys.categorySlug] === "string"
          ? (payload[keys.categorySlug] as string).trim()
          : "",
    });
  }
  return shelves;
}

/**
 * Computes minimal atomic per-slug PUT payloads to add/remove `productId`
 * across homepage product shelves so multiple changes on `home-merchandising`
 * merge into a single request without clobbering sibling shelf fields.
 */
export function buildUpdatedShelfPayloads(
  blocks: CmsBlock[],
  shelves: ShelfDescriptor[],
  productId: string,
  selectedSectionIds: ReadonlySet<string>
): ShelfBlockUpdatePayload[] {
  const bySlug = new Map<string, CmsBlock>();
  for (const b of blocks) {
    bySlug.set(b.slug, b);
  }

  const staged = new Map<string, ShelfBlockUpdatePayload>();

  for (const shelf of shelves) {
    const currentlyIn = shelf.productIds.includes(productId);
    const shouldBeIn = selectedSectionIds.has(shelf.sectionId);
    if (currentlyIn === shouldBeIn) continue;

    const existingBlock = bySlug.get(shelf.slug);
    const entry =
      staged.get(shelf.slug) ??
      {
        slug: shelf.slug,
        sectionType: existingBlock?.sectionType ?? "EDITORIAL_STORY",
        title: existingBlock?.title ?? shelf.label,
        isPublished: existingBlock?.isPublished ?? true,
        payload: structuredClone(existingBlock?.payload ?? {}),
      };

    const keys = getShelfFieldKeys(shelf.shelfKey);
    const currentList = readStringArray(entry.payload[keys.productIds]);
    entry.payload[keys.productIds] = shouldBeIn
      ? currentList.includes(productId)
        ? currentList
        : [...currentList, productId]
      : currentList.filter((id) => id !== productId);

    staged.set(shelf.slug, entry);
  }

  return [...staged.values()];
}
