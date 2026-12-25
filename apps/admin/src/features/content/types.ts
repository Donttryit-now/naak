export type CmsSectionType =
  | "HERO_BANNER"
  | "PURITY_GUIDE"
  | "POLICY_PAGE"
  | "ANNOUNCEMENT_BAR"
  | "EDITORIAL_STORY";

export interface CmsBlock {
  id: string;
  slug: string;
  sectionType: CmsSectionType;
  title: string;
  payload: Record<string, unknown>;
  isPublished: boolean;
  updatedAt: string;
}

export type HomeSectionKind =
  | "hero"
  | "categories"
  | "product-shelf"
  | "editorial-split"
  | "gender"
  | "occasion"
  | "feature-banner"
  | "showcase-grid";

export type HomeProductShelfKey = "bestSellers" | "newArrivals" | "explore";

export interface HomeLayoutSectionEntry {
  id: string;
  kind: HomeSectionKind;
  slug: string;
  label: string;
  visible: boolean;
  shelfKey?: HomeProductShelfKey;
}

export interface SubcategoryCardDraft {
  id: string;
  label: string;
  href: string;
  imageSrc: string;
  imageAlt: string;
}

export interface ShowcaseCardDraft {
  id: string;
  slug?: string;
  label?: string;
  heading?: string;
  ctaLabel?: string;
  ctaHref?: string;
  href?: string;
  imageSrc: string;
  imageAlt: string;
  subcategories?: SubcategoryCardDraft[];
}

export interface ShelfProductSummary {
  id: string;
  slug: string;
  title: string;
  purity: "925" | "990" | "999";
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  thumbnailR2Key: string | null;
  indicativePricePaise: number;
  onlineAvailableQty: number;
  inStock: boolean;
  variants: Array<{ skuCode: string }>;
}

export interface ShelfCategorySummary {
  id: string;
  slug: string;
  name: string;
}

export interface ShelfDescriptor {
  sectionId: string;
  label: string;
  slug: string;
  shelfKey?: HomeProductShelfKey;
  productIds: string[];
  limit: number;
  autoFill: boolean;
  categorySlug: string;
}

export interface ShelfBlockUpdatePayload {
  slug: string;
  sectionType: CmsSectionType;
  title: string;
  isPublished: boolean;
  payload: Record<string, unknown>;
}
