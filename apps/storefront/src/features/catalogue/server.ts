import type { CmsContentBlockDto, ProductCard } from "@silver/api-contracts";
import {
  formatInrPaise,
  formatPurityLabel,
  resolveMediaUrl,
} from "../../lib/config/api";
import {
  fetchAllPublicProducts,
  fetchPublicCategories,
  fetchPublicCollections,
} from "../../lib/server/dal/public/catalogue";
import { fetchPublicContentMap } from "../../lib/server/dal/public/content";

function cmsStr(val: unknown, fallback: string): string {
  return typeof val === "string" && val.trim().length > 0 ? val : fallback;
}
import type {
  BestSellerProductViewModel,
  BestSellersViewModel,
  CategoryCardViewModel,
  CategoryPageViewModel,
  CategorySubcategoryViewModel,
  EditorialShowcaseCardViewModel,
  ShopByCategoryViewModel,
  ShopByGenderViewModel,
  ShopByOccasionViewModel,
} from "./types";

function mapWireProductToCard(
  product: ProductCard,
  categoryNameById?: ReadonlyMap<string, string>
): BestSellerProductViewModel {
  const categoryName = categoryNameById?.get(product.categoryId);
  return {
    id: product.id,
    productId: product.id,
    slug: product.slug,
    name: product.title,
    formattedPrice: formatInrPaise(product.indicativePrice.amountMinor),
    imageSrc: resolveMediaUrl(product.thumbnailR2Key, "/images/hero-silver.jpg"),
    imageAlt: product.title,
    href: `/products/${product.slug}`,
    availability: product.inStock ? "In Stock" : "Out of Stock",
    categories: categoryName ? [categoryName] : [formatPurityLabel(product.purity)],
    tags: [`${product.purity} Silver`, "Hallmarked"],
  };
}

async function loadCatalogueWithCategories(): Promise<{
  products: BestSellerProductViewModel[];
  rawProducts: ProductCard[];
  categoryIdBySlug: Map<string, string>;
  categoryNameById: Map<string, string>;
}> {
  const [rawProducts, categoriesRes] = await Promise.all([
    fetchAllPublicProducts(),
    fetchPublicCategories(),
  ]);

  const categoryIdBySlug = new Map<string, string>();
  const categoryNameById = new Map<string, string>();
  for (const cat of categoriesRes.items) {
    categoryIdBySlug.set(cat.slug.toLowerCase(), cat.id);
    categoryNameById.set(cat.id, cat.name);
  }

  return {
    rawProducts,
    products: rawProducts.map((item) => mapWireProductToCard(item, categoryNameById)),
    categoryIdBySlug,
    categoryNameById,
  };
}

const DEFAULT_SHOP_BY_CATEGORIES: CategoryCardViewModel[] = [
  {
    id: "cat-jewellery",
    slug: "jewellery",
    label: "JEWELLERY",
    imageSrc: "/images/categories/jewellery.jpg",
    imageAlt: "925 sterling silver jewellery",
    href: "/categories/jewellery",
    subcategories: [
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
  },
  {
    id: "cat-pooja",
    slug: "pooja",
    label: "POOJA",
    imageSrc: "/images/categories/pooja.jpg",
    imageAlt: "925 pure silver pooja essentials",
    href: "/categories/pooja",
    subcategories: [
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
  },
  {
    id: "cat-dining",
    slug: "dining",
    label: "DINING",
    imageSrc: "/images/categories/dining.jpg",
    imageAlt: "925 pure silver dining and tableware",
    href: "/categories/dining",
    subcategories: [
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
  },
];

const DEFAULT_GENDER_ITEMS: EditorialShowcaseCardViewModel[] = [
  {
    id: "gender-women",
    slug: "women",
    label: "Women",
    imageSrc: "/images/gender-women.jpg",
    imageAlt: "925 sterling silver jewellery for women",
    href: "/categories/women",
  },
  {
    id: "gender-men",
    slug: "men",
    label: "Men",
    imageSrc: "/images/gender-men.jpg",
    imageAlt: "925 sterling silver jewellery for men",
    href: "/categories/men",
  },
  {
    id: "gender-kids",
    slug: "kids",
    label: "Kids",
    imageSrc: "/images/gender-kids.jpg",
    imageAlt: "925 sterling silver jewellery for kids",
    href: "/categories/kids",
  },
];

const DEFAULT_OCCASION_ITEMS: EditorialShowcaseCardViewModel[] = [
  {
    id: "occasion-marriages",
    slug: "marriages",
    label: "Marriages",
    imageSrc: "/images/occasion-marriages.jpg",
    imageAlt: "925 sterling silver wedding and marriage jewellery",
    href: "/categories/marriages",
  },
  {
    id: "occasion-housewarming",
    slug: "housewarming",
    label: "Housewarming",
    imageSrc: "/images/occasion-housewarming.jpg",
    imageAlt: "925 pure silver housewarming pooja and tableware",
    href: "/categories/housewarming",
  },
  {
    id: "occasion-festivals",
    slug: "festivals",
    label: "Festivals",
    imageSrc: "/images/occasion-festivals.jpg",
    imageAlt: "925 pure silver festival gifts and silverware",
    href: "/categories/festivals",
  },
];

function mapSubcategories(
  raw: unknown,
  fallback: CategorySubcategoryViewModel[]
): CategorySubcategoryViewModel[] {
  if (!Array.isArray(raw)) {
    return fallback;
  }
  const result: CategorySubcategoryViewModel[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    const obj = raw[idx] as Record<string, unknown> | undefined;
    if (!obj || typeof obj !== "object") continue;
    const label = cmsStr(obj.label, "");
    if (!label) continue;
    result.push({
      id: cmsStr(obj.id, `sub-${idx + 1}`),
      label,
      href: cmsStr(obj.href, "/collections/all"),
      imageSrc: resolveMediaUrl(
        typeof obj.imageSrc === "string" ? obj.imageSrc : null,
        "/images/hero-silver.jpg"
      ),
      imageAlt: cmsStr(obj.imageAlt, label),
    });
  }
  return result;
}

function mapShowcaseItems(
  rawItems: unknown[],
  defaults: EditorialShowcaseCardViewModel[],
  slugPrefix: string
): EditorialShowcaseCardViewModel[] {
  const mapped: EditorialShowcaseCardViewModel[] = [];
  for (let idx = 0; idx < rawItems.length; idx++) {
    const item = rawItems[idx] as Record<string, unknown> | undefined;
    if (!item || typeof item !== "object") continue;
    const def = defaults.find(
      (d) =>
        (typeof item.id === "string" && d.id === item.id) ||
        (typeof item.slug === "string" && d.slug === item.slug)
    );
    const label = cmsStr(item.label, def?.label ?? `Card ${idx + 1}`);
    const slug = cmsStr(
      item.slug,
      def?.slug ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    );
    mapped.push({
      id: cmsStr(item.id, def?.id ?? `${slugPrefix}-${slug || idx + 1}`),
      slug: slug || `${slugPrefix}-${idx + 1}`,
      label,
      href: cmsStr(item.href, def?.href ?? `/categories/${slug || "all"}`),
      imageSrc: resolveMediaUrl(
        typeof item.imageSrc === "string" ? item.imageSrc : null,
        def?.imageSrc ?? "/images/hero-silver.jpg"
      ),
      imageAlt: cmsStr(item.imageAlt, def?.imageAlt ?? label),
    });
  }
  return mapped;
}

export async function getShopByCategorySectionData(
  slug = "home-categories",
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<ShopByCategoryViewModel | null> {
  const cmsMap = providedMap ?? (await fetchPublicContentMap());
  const hasLayout = cmsMap.has("home-layout");
  const block = cmsMap.get(slug);

  if (!block) {
    if (slug === "home-categories" && !hasLayout) {
      return { heading: "SHOP BY CATEGORY", categories: DEFAULT_SHOP_BY_CATEGORIES };
    }
    return null;
  }

  const cms = block.payload ?? {};
  const heading = cmsStr(cms.heading, block.title || "SHOP BY CATEGORY");
  if (!Array.isArray(cms.items)) {
    return slug === "home-categories" && !hasLayout
      ? { heading, categories: DEFAULT_SHOP_BY_CATEGORIES }
      : null;
  }

  const categories: CategoryCardViewModel[] = [];
  for (let idx = 0; idx < cms.items.length; idx++) {
    const item = cms.items[idx] as Record<string, unknown> | undefined;
    if (!item || typeof item !== "object") continue;
    const def = DEFAULT_SHOP_BY_CATEGORIES.find(
      (d) =>
        (typeof item.id === "string" && d.id === item.id) ||
        (typeof item.slug === "string" && d.slug === item.slug)
    );
    const label = cmsStr(item.label, def?.label ?? `Category ${idx + 1}`);
    const itemSlug = cmsStr(
      item.slug,
      def?.slug ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    );
    categories.push({
      id: cmsStr(item.id, def?.id ?? `cat-${itemSlug || idx + 1}`),
      slug: itemSlug || `cat-${idx + 1}`,
      label,
      imageSrc: resolveMediaUrl(
        typeof item.imageSrc === "string" ? item.imageSrc : null,
        def?.imageSrc ?? "/images/hero-silver.jpg"
      ),
      imageAlt: cmsStr(item.imageAlt, def?.imageAlt ?? label),
      href: cmsStr(item.href, def?.href ?? `/categories/${itemSlug || "all"}`),
      subcategories: mapSubcategories(item.subcategories, def?.subcategories ?? []),
    });
  }

  if (categories.length === 0) {
    return null;
  }

  return { heading, categories };
}

export async function getShopByCategoryData(): Promise<ShopByCategoryViewModel> {
  return (
    (await getShopByCategorySectionData("home-categories")) ?? {
      heading: "SHOP BY CATEGORY",
      categories: DEFAULT_SHOP_BY_CATEGORIES,
    }
  );
}

export async function getShopByGenderSectionData(
  slug = "home-gender",
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<ShopByGenderViewModel | null> {
  const cmsMap = providedMap ?? (await fetchPublicContentMap());
  const hasLayout = cmsMap.has("home-layout");
  const block = cmsMap.get(slug);

  if (!block) {
    if (slug === "home-gender" && !hasLayout) {
      return {
        heading: "Shop by Gender",
        description: "Perfect jewellery for Women, Men, Kids",
        items: DEFAULT_GENDER_ITEMS,
      };
    }
    return null;
  }

  const cms = block.payload ?? {};
  const heading = cmsStr(cms.heading, block.title || "Shop by Gender");
  const description = typeof cms.description === "string" ? cms.description : "";
  if (!Array.isArray(cms.items)) {
    return slug === "home-gender" && !hasLayout
      ? {
          heading,
          description: description || "Perfect jewellery for Women, Men, Kids",
          items: DEFAULT_GENDER_ITEMS,
        }
      : null;
  }

  const items = mapShowcaseItems(cms.items, DEFAULT_GENDER_ITEMS, "gender");
  if (items.length === 0) {
    return null;
  }
  return { heading, description, items };
}

export async function getShopByGenderData(): Promise<ShopByGenderViewModel> {
  return (
    (await getShopByGenderSectionData("home-gender")) ?? {
      heading: "Shop by Gender",
      description: "Perfect jewellery for Women, Men, Kids",
      items: DEFAULT_GENDER_ITEMS,
    }
  );
}

export async function getShopByOccasionSectionData(
  slug = "home-occasion",
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<ShopByOccasionViewModel | null> {
  const cmsMap = providedMap ?? (await fetchPublicContentMap());
  const hasLayout = cmsMap.has("home-layout");
  const block = cmsMap.get(slug);

  if (!block) {
    if (slug === "home-occasion" && !hasLayout) {
      return {
        heading: "Shop by Occasion",
        description:
          "Find silver jewellery for weddings, housewarmings and Indian festivals.",
        items: DEFAULT_OCCASION_ITEMS,
      };
    }
    return null;
  }

  const cms = block.payload ?? {};
  const heading = cmsStr(cms.heading, block.title || "Shop by Occasion");
  const description = typeof cms.description === "string" ? cms.description : "";
  if (!Array.isArray(cms.items)) {
    return slug === "home-occasion" && !hasLayout
      ? {
          heading,
          description:
            description ||
            "Find silver jewellery for weddings, housewarmings and Indian festivals.",
          items: DEFAULT_OCCASION_ITEMS,
        }
      : null;
  }

  const items = mapShowcaseItems(cms.items, DEFAULT_OCCASION_ITEMS, "occasion");
  if (items.length === 0) {
    return null;
  }
  return { heading, description, items };
}

export async function getShopByOccasionData(): Promise<ShopByOccasionViewModel> {
  return (
    (await getShopByOccasionSectionData("home-occasion")) ?? {
      heading: "Shop by Occasion",
      description:
        "Find silver jewellery for weddings, housewarmings and Indian festivals.",
      items: DEFAULT_OCCASION_ITEMS,
    }
  );
}

export async function getShowcaseGridData(
  slug: string,
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<ShopByOccasionViewModel | null> {
  const cmsMap = providedMap ?? (await fetchPublicContentMap());
  const block = cmsMap.get(slug);
  if (!block) {
    return null;
  }
  const cms = block.payload ?? {};
  const rawItems = Array.isArray(cms.items) ? cms.items : [];
  const items = mapShowcaseItems(rawItems, [], slug);
  if (items.length === 0) {
    return null;
  }
  return {
    heading: cmsStr(cms.heading, block.title || "Featured Edit"),
    description: typeof cms.description === "string" ? cms.description : "",
    items,
  };
}

function parseStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === "string" && item.trim().length > 0) {
      out.push(item.trim());
    }
  }
  return out;
}

function filterCatalogueByCategorySlug(
  catalogue: {
    products: BestSellerProductViewModel[];
    rawProducts: ProductCard[];
    categoryIdBySlug: Map<string, string>;
  },
  categorySlug: string
): BestSellerProductViewModel[] {
  const normalized = categorySlug.trim().toLowerCase();
  if (!normalized) return catalogue.products;

  const exactCatId = catalogue.categoryIdBySlug.get(normalized);
  if (exactCatId) {
    const matchedIds = new Set(
      catalogue.rawProducts
        .filter((p) => p.categoryId === exactCatId)
        .map((p) => p.id)
    );
    return catalogue.products.filter((p) => matchedIds.has(p.id));
  }

  const kw = normalized.replace(/-/g, " ");
  return catalogue.products.filter((p) =>
    `${p.name} ${p.slug} ${(p.categories ?? []).join(" ")}`
      .toLowerCase()
      .includes(kw)
  );
}

function resolveShelfProducts(args: {
  catalogue: {
    products: BestSellerProductViewModel[];
    rawProducts: ProductCard[];
    categoryIdBySlug: Map<string, string>;
  };
  pinnedIds: string[];
  categorySlug: string;
  limit: number;
  autoFill: boolean;
  offset: number;
  isNewArrivalsDefaultSlice?: boolean;
}): BestSellerProductViewModel[] {
  const byId = new Map<string, BestSellerProductViewModel>();
  for (const p of args.catalogue.products) {
    byId.set(p.id, p);
  }

  const seen = new Set<string>();
  const selected: BestSellerProductViewModel[] = [];
  for (const id of args.pinnedIds) {
    if (seen.has(id)) continue;
    const match = byId.get(id);
    if (!match) continue;
    seen.add(id);
    selected.push(match);
  }

  if (args.autoFill && selected.length < args.limit) {
    let pool = filterCatalogueByCategorySlug(args.catalogue, args.categorySlug);
    if (
      args.isNewArrivalsDefaultSlice &&
      args.pinnedIds.length === 0 &&
      !args.categorySlug
    ) {
      const sliced = pool.slice(4, 4 + args.limit);
      pool = sliced.length > 0 ? sliced : pool;
    } else if (args.offset > 0) {
      pool = pool.slice(args.offset);
    }

    for (const candidate of pool) {
      if (selected.length >= args.limit) break;
      if (seen.has(candidate.id)) continue;
      seen.add(candidate.id);
      selected.push(candidate);
    }
  }

  return selected.slice(0, args.limit);
}

export async function getCustomProductShelfData(
  slug: string,
  shelfKey?: "bestSellers" | "newArrivals" | "explore",
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<BestSellersViewModel | null> {
  const [catalogue, cmsMap] = await Promise.all([
    loadCatalogueWithCategories().catch(() => ({
      products: [] as BestSellerProductViewModel[],
      rawProducts: [] as ProductCard[],
      categoryIdBySlug: new Map<string, string>(),
      categoryNameById: new Map<string, string>(),
    })),
    providedMap ? Promise.resolve(providedMap) : fetchPublicContentMap(),
  ]);

  const hasLayout = cmsMap.has("home-layout");
  const block = cmsMap.get(slug);

  if (slug === "home-merchandising" && shelfKey) {
    if (!block && hasLayout) {
      return null;
    }
    const cms = block?.payload ?? {};
    const defaultLimit = shelfKey === "explore" ? 16 : 4;
    const rawLimit = Number(cms[`${shelfKey}Limit`]);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(24, Math.floor(rawLimit))
        : defaultLimit;
    const autoFill = cms[`${shelfKey}AutoFill`] !== false;
    const categorySlug =
      typeof cms[`${shelfKey}CategorySlug`] === "string"
        ? (cms[`${shelfKey}CategorySlug`] as string).trim()
        : "";
    const pinnedIds = parseStringArray(cms[`${shelfKey}ProductIds`]);

    const products = resolveShelfProducts({
      catalogue,
      pinnedIds,
      categorySlug,
      limit,
      autoFill,
      offset: 0,
      isNewArrivalsDefaultSlice: shelfKey === "newArrivals",
    });

    if (products.length === 0) {
      return null;
    }

    if (shelfKey === "bestSellers") {
      return {
        id: "best-sellers",
        heading: cmsStr(cms.bestSellersHeading, "Best Sellers"),
        ctaLabel: cmsStr(cms.bestSellersCtaLabel, "Shop Best Sellers"),
        ctaHref: cmsStr(cms.bestSellersCtaHref, "/collections/all"),
        products,
      };
    }
    if (shelfKey === "newArrivals") {
      return {
        id: "new-arrivals",
        heading: cmsStr(cms.newArrivalsHeading, "New Arrivals"),
        ctaLabel: cmsStr(cms.newArrivalsCtaLabel, "Shop New Arrivals"),
        ctaHref: cmsStr(cms.newArrivalsCtaHref, "/collections/all"),
        products,
      };
    }
    return {
      id: "explore-collection",
      heading: cmsStr(cms.exploreHeading, "Explore Collection"),
      ctaLabel: cmsStr(cms.exploreCtaLabel, "Shop All"),
      ctaHref: cmsStr(cms.exploreCtaHref, "/collections/all"),
      products,
    };
  }

  if (!block) {
    return null;
  }

  const cms = block.payload ?? {};
  const categorySlug =
    typeof cms.categorySlug === "string" ? cms.categorySlug.trim() : "";
  const rawLimit = Number(cms.limit);
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(24, Math.floor(rawLimit))
      : 4;
  const rawOffset = Number(cms.offset);
  const offset =
    Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;
  const autoFill = cms.autoFill !== false;
  const pinnedIds = parseStringArray(cms.productIds);

  const products = resolveShelfProducts({
    catalogue,
    pinnedIds,
    categorySlug,
    limit,
    autoFill,
    offset,
  });

  if (products.length === 0) {
    return null;
  }

  return {
    id: slug,
    heading: cmsStr(cms.heading, block.title || "Featured Products"),
    ctaLabel: cmsStr(cms.ctaLabel, "Shop All"),
    ctaHref: cmsStr(
      cms.ctaHref,
      categorySlug ? `/categories/${categorySlug}` : "/collections/all"
    ),
    products,
  };
}

export async function getBestSellersData(): Promise<BestSellersViewModel> {
  return (
    (await getCustomProductShelfData("home-merchandising", "bestSellers")) ?? {
      id: "best-sellers",
      heading: "Best Sellers",
      ctaLabel: "Shop Best Sellers",
      ctaHref: "/collections/all",
      products: [],
    }
  );
}

export async function getNewArrivalsData(): Promise<BestSellersViewModel> {
  return (
    (await getCustomProductShelfData("home-merchandising", "newArrivals")) ?? {
      id: "new-arrivals",
      heading: "New Arrivals",
      ctaLabel: "Shop New Arrivals",
      ctaHref: "/collections/all",
      products: [],
    }
  );
}

export async function getExploreCollectionData(): Promise<BestSellersViewModel> {
  return (
    (await getCustomProductShelfData("home-merchandising", "explore")) ?? {
      id: "explore-collection",
      heading: "Explore Collection",
      ctaLabel: "Shop All",
      ctaHref: "/collections/all",
      products: [],
    }
  );
}

export async function getAllCatalogueProducts(): Promise<
  BestSellerProductViewModel[]
> {
  const { products } = await loadCatalogueWithCategories().catch(() => ({
    products: [] as BestSellerProductViewModel[],
  }));
  return products;
}

export async function getSimilarProductsData(
  currentSlug: string,
  category?: string
): Promise<BestSellersViewModel> {
  const allProducts = (await getAllCatalogueProducts()).filter(
    (product) => product.slug !== currentSlug
  );

  const normalizedCategory = category?.trim().toLowerCase() ?? "";
  const categoryStem = normalizedCategory.endsWith("s")
    ? normalizedCategory.slice(0, -1)
    : normalizedCategory;

  const matching: BestSellerProductViewModel[] = [];
  const rest: BestSellerProductViewModel[] = [];

  for (const product of allProducts) {
    const haystack =
      `${product.name} ${product.slug} ${(product.categories ?? []).join(" ")}`.toLowerCase();
    if (categoryStem && haystack.includes(categoryStem)) {
      matching.push(product);
    } else {
      rest.push(product);
    }
  }

  return {
    id: "see-similar",
    heading: "See Similar",
    ctaLabel: "Shop All",
    ctaHref: "/collections/all",
    products: [...matching, ...rest].slice(0, 4),
  };
}

const CATEGORY_KEYWORDS: Record<string, readonly string[]> = {
  jewellery: [
    "ring",
    "bracelet",
    "bangle",
    "cuff",
    "kada",
    "necklace",
    "chain",
    "earring",
    "pendant",
    "anklet",
    "haram",
  ],
  pooja: ["pooja", "diya", "kalash", "thali", "idol", "silverware"],
  dining: ["dining", "bowl", "glass", "spoon", "tumbler", "plate", "silverware"],
  women: ["necklace", "haram", "bracelet", "earring", "anklet", "pendant", "bangle", "ring"],
  men: ["chain", "curb", "signet", "cuff", "bracelet", "band", "ring"],
  kids: ["bangle", "bracelet", "anklet", "charm", "pendant"],
  marriages: ["necklace", "haram", "bangle", "earring", "bracelet", "anklet", "diya", "bowl"],
  housewarming: ["pooja", "diya", "kalash", "bowl", "glass", "tumbler", "thali"],
  festivals: ["pendant", "bangle", "necklace", "earring", "bracelet", "diya", "bowl"],
  bracelets: ["bracelet", "bangle", "cuff", "kada"],
  rings: ["ring"],
  necklaces: ["necklace", "chain", "choker", "haram"],
  earrings: ["earring", "stud", "jhumka"],
  pendants: ["pendant", "charm"],
  chains: ["chain", "necklace"],
  anklets: ["anklet", "payal"],
  "silver-rings": ["ring"],
  "silver-necklaces": ["necklace", "haram"],
  "silver-earrings": ["earring", "stud"],
  "pure-silverware": ["pooja", "diya", "kalash", "bowl", "tumbler"],
};

function formatTitleCase(value: string): string {
  return value
    .split("-")
    .map((part) =>
      part.length > 0
        ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
        : part
    )
    .join(" ");
}

const GENDER_SLUGS = new Set(["women", "men", "kids"]);
const OCCASION_SLUGS = new Set(["marriages", "housewarming", "festivals"]);

export async function getCategoryPageData(
  slug: string
): Promise<CategoryPageViewModel | null> {
  const [{ products: allProducts, rawProducts }, categoriesRes] =
    await Promise.all([
      loadCatalogueWithCategories().catch(() => ({
        products: [] as BestSellerProductViewModel[],
        rawProducts: [] as ProductCard[],
        categoryIdBySlug: new Map<string, string>(),
        categoryNameById: new Map<string, string>(),
      })),
      fetchPublicCategories().catch(() => ({ items: [] })),
    ]);

  const normalizedSlug = slug.trim().toLowerCase();

  // Shop by Gender — powered directly by product `genders` tags managed in Admin
  if (GENDER_SLUGS.has(normalizedSlug)) {
    const matchedIds = new Set(
      rawProducts
        .filter((p) => (p.genders ?? []).includes(normalizedSlug))
        .map((p) => p.id)
    );
    const matched = allProducts.filter((p) => matchedIds.has(p.id));
    return {
      slug: normalizedSlug,
      kind: "category",
      audienceLabel: "Shop by Gender",
      title: formatTitleCase(normalizedSlug),
      productCount: matched.length,
      products: matched,
      siblingCategories: [
        { slug: "all", label: "All Categories", href: "/categories/all" },
        { slug: "women", label: "Women", href: "/categories/women" },
        { slug: "men", label: "Men", href: "/categories/men" },
        { slug: "kids", label: "Kids", href: "/categories/kids" },
      ],
    };
  }

  // Shop by Occasion — powered directly by product `occasions` tags managed in Admin
  if (OCCASION_SLUGS.has(normalizedSlug)) {
    const matchedIds = new Set(
      rawProducts
        .filter((p) => (p.occasions ?? []).includes(normalizedSlug))
        .map((p) => p.id)
    );
    const matched = allProducts.filter((p) => matchedIds.has(p.id));
    return {
      slug: normalizedSlug,
      kind: "category",
      audienceLabel: "Shop by Occasion",
      title: formatTitleCase(normalizedSlug),
      productCount: matched.length,
      products: matched,
      siblingCategories: [
        { slug: "all", label: "All Categories", href: "/categories/all" },
        { slug: "marriages", label: "Marriages", href: "/categories/marriages" },
        { slug: "housewarming", label: "Housewarming", href: "/categories/housewarming" },
        { slug: "festivals", label: "Festivals", href: "/categories/festivals" },
      ],
    };
  }

  const siblingCategories = [
    { slug: "all", label: "All Categories", href: "/categories/all" },
    ...categoriesRes.items.map((item) => ({
      slug: item.slug,
      label: item.name,
      href: `/categories/${item.slug}`,
    })),
  ];

  if (normalizedSlug === "all") {
    return {
      slug: "all",
      kind: "category",
      title: "All Categories",
      productCount: allProducts.length,
      products: allProducts,
      siblingCategories,
    };
  }

  // Exact active D1 category slug match — always reflects real DB name, products & return policy
  const exactCat = categoriesRes.items.find(
    (c) => c.slug.toLowerCase() === normalizedSlug
  );
  if (exactCat) {
    const matchedIds = new Set(
      rawProducts.filter((p) => p.categoryId === exactCat.id).map((p) => p.id)
    );
    const exactProducts = allProducts.filter((p) => matchedIds.has(p.id));
    const returnPolicyNote =
      exactCat.isReturnable && exactCat.returnWindowDays > 0
        ? `${exactCat.returnWindowDays}-day return & exchange eligible`
        : "Non-returnable hygiene category";
    return {
      slug: exactCat.slug,
      kind: "category",
      title: exactCat.name,
      returnPolicyNote,
      productCount: exactProducts.length,
      products: exactProducts,
      siblingCategories,
    };
  }

  let title: string;
  let audienceLabel: string | undefined;
  let categoryKey: string;

  const legacyMatch = /^(women|men)-([a-z]+)$/.exec(normalizedSlug);

  if (legacyMatch) {
    audienceLabel = legacyMatch[1] === "men" ? "Men" : "Women";
    categoryKey = legacyMatch[2] ?? normalizedSlug;
    title = `${audienceLabel}'s ${formatTitleCase(categoryKey)}`;
  } else if (normalizedSlug in CATEGORY_KEYWORDS) {
    categoryKey = normalizedSlug;
    title = formatTitleCase(normalizedSlug);
  } else {
    return null;
  }

  const keywords = CATEGORY_KEYWORDS[categoryKey] ?? [categoryKey];
  const filtered = allProducts.filter((product) => {
    const haystack =
      `${product.name} ${product.slug} ${(product.categories ?? []).join(" ")}`.toLowerCase();
    return keywords.some((kw) => haystack.includes(kw));
  });

  return {
    slug: normalizedSlug,
    kind: "category",
    title,
    audienceLabel,
    productCount: filtered.length,
    products: filtered,
    siblingCategories,
  };
}

export async function getCollectionPageData(
  slug: string
): Promise<CategoryPageViewModel | null> {
  const normalizedSlug = slug.trim().toLowerCase();
  const [{ products: allProducts, rawProducts }, collectionsRes] =
    await Promise.all([
      loadCatalogueWithCategories().catch(() => ({
        products: [] as BestSellerProductViewModel[],
        rawProducts: [] as ProductCard[],
        categoryIdBySlug: new Map<string, string>(),
        categoryNameById: new Map<string, string>(),
      })),
      fetchPublicCollections().catch(() => ({ items: [] })),
    ]);

  const siblingCategories = [
    { slug: "all", label: "All Jewellery", href: "/collections/all" },
    ...collectionsRes.items.map((item) => ({
      slug: item.slug,
      label: item.title,
      href: `/collections/${item.slug}`,
    })),
  ];

  if (normalizedSlug === "all") {
    return {
      slug: "all",
      kind: "collection",
      title: "All Jewellery & Silverware",
      productCount: allProducts.length,
      products: allProducts,
      siblingCategories,
    };
  }

  if (normalizedSlug === "best-sellers" || normalizedSlug === "new-arrivals") {
    const shelfKey =
      normalizedSlug === "best-sellers" ? "bestSellers" : "newArrivals";
    const shelf = await getCustomProductShelfData("home-merchandising", shelfKey);
    const shelfProducts = shelf?.products ?? [];
    return {
      slug: normalizedSlug,
      kind: "collection",
      title: shelf?.heading ?? formatTitleCase(normalizedSlug),
      productCount: shelfProducts.length,
      products: shelfProducts,
      siblingCategories,
    };
  }

  const exactCollection = collectionsRes.items.find(
    (item) => item.slug.toLowerCase() === normalizedSlug
  );
  if (!exactCollection) {
    return null;
  }

  const matchedIds = new Set(
    rawProducts
      .filter((p) => p.primaryCollectionId === exactCollection.id)
      .map((p) => p.id)
  );
  const collectionProducts = allProducts.filter((p) => matchedIds.has(p.id));
  return {
    slug: exactCollection.slug,
    kind: "collection",
    title: exactCollection.title,
    description: exactCollection.description,
    heroImageSrc: exactCollection.heroMediaR2Key
      ? resolveMediaUrl(exactCollection.heroMediaR2Key)
      : null,
    productCount: collectionProducts.length,
    products: collectionProducts,
    siblingCategories,
  };
}
