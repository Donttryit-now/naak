import type { ProductCard } from "@silver/api-contracts";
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
  CategoryPageViewModel,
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

export async function getShopByCategoryData(): Promise<ShopByCategoryViewModel> {
  const cmsMap = await fetchPublicContentMap();
  const cms = cmsMap.get("home-categories")?.payload ?? {};
  const cmsItems = Array.isArray(cms.items) ? (cms.items as Array<Record<string, unknown>>) : [];
  const base: ShopByCategoryViewModel = {
    heading: cmsStr(cms.heading, "SHOP BY CATEGORY"),
    categories: [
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
    ],
  };

  return {
    heading: base.heading,
    categories: base.categories.map((cat) => {
      const over = cmsItems.find((item) => item?.slug === cat.slug || item?.id === cat.id);
      if (!over) return cat;
      return {
        ...cat,
        label: cmsStr(over.label, cat.label),
        href: cmsStr(over.href, cat.href),
        imageSrc: resolveMediaUrl(
          typeof over.imageSrc === "string" ? over.imageSrc : null,
          cat.imageSrc
        ),
      };
    }),
  };
}

export async function getShopByGenderData(): Promise<ShopByGenderViewModel> {
  const cmsMap = await fetchPublicContentMap();
  const cms = cmsMap.get("home-gender")?.payload ?? {};
  const cmsItems = Array.isArray(cms.items) ? (cms.items as Array<Record<string, unknown>>) : [];
  const defaults = [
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
  return {
    heading: cmsStr(cms.heading, "Shop by Gender"),
    description: cmsStr(cms.description, "Perfect jewellery for Women, Men, Kids"),
    items: defaults.map((it) => {
      const over = cmsItems.find((c) => c?.slug === it.slug || c?.id === it.id);
      if (!over) return it;
      return {
        ...it,
        label: cmsStr(over.label, it.label),
        href: cmsStr(over.href, it.href),
        imageSrc: resolveMediaUrl(
          typeof over.imageSrc === "string" ? over.imageSrc : null,
          it.imageSrc
        ),
      };
    }),
  };
}

export async function getShopByOccasionData(): Promise<ShopByOccasionViewModel> {
  const cmsMap = await fetchPublicContentMap();
  const cms = cmsMap.get("home-occasion")?.payload ?? {};
  const cmsItems = Array.isArray(cms.items) ? (cms.items as Array<Record<string, unknown>>) : [];
  const defaults = [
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
  return {
    heading: cmsStr(cms.heading, "Shop by Occasion"),
    description: cmsStr(
      cms.description,
      "Find silver jewellery for weddings, housewarmings and Indian festivals."
    ),
    items: defaults.map((it) => {
      const over = cmsItems.find((c) => c?.slug === it.slug || c?.id === it.id);
      if (!over) return it;
      return {
        ...it,
        label: cmsStr(over.label, it.label),
        href: cmsStr(over.href, it.href),
        imageSrc: resolveMediaUrl(
          typeof over.imageSrc === "string" ? over.imageSrc : null,
          it.imageSrc
        ),
      };
    }),
  };
}

export async function getBestSellersData(): Promise<BestSellersViewModel> {
  const [{ products }, cmsMap] = await Promise.all([
    loadCatalogueWithCategories().catch(() => ({
      products: [] as BestSellerProductViewModel[],
    })),
    fetchPublicContentMap(),
  ]);
  const cms = cmsMap.get("home-merchandising")?.payload ?? {};

  return {
    id: "best-sellers",
    heading: cmsStr(cms.bestSellersHeading, "Best Sellers"),
    ctaLabel: cmsStr(cms.bestSellersCtaLabel, "Shop Best Sellers"),
    ctaHref: cmsStr(cms.bestSellersCtaHref, "/collections/all"),
    products: products.slice(0, 4),
  };
}

export async function getNewArrivalsData(): Promise<BestSellersViewModel> {
  const [{ products }, cmsMap] = await Promise.all([
    loadCatalogueWithCategories().catch(() => ({
      products: [] as BestSellerProductViewModel[],
    })),
    fetchPublicContentMap(),
  ]);
  const cms = cmsMap.get("home-merchandising")?.payload ?? {};

  const slice = products.slice(4, 8);
  return {
    id: "new-arrivals",
    heading: cmsStr(cms.newArrivalsHeading, "New Arrivals"),
    ctaLabel: cmsStr(cms.newArrivalsCtaLabel, "Shop New Arrivals"),
    ctaHref: cmsStr(cms.newArrivalsCtaHref, "/collections/all"),
    products: slice.length > 0 ? slice : products.slice(0, 4),
  };
}

export async function getExploreCollectionData(): Promise<BestSellersViewModel> {
  const [{ products }, cmsMap] = await Promise.all([
    loadCatalogueWithCategories().catch(() => ({
      products: [] as BestSellerProductViewModel[],
    })),
    fetchPublicContentMap(),
  ]);
  const cms = cmsMap.get("home-merchandising")?.payload ?? {};

  return {
    id: "explore-collection",
    heading: cmsStr(cms.exploreHeading, "Explore Collection"),
    ctaLabel: cmsStr(cms.exploreCtaLabel, "Shop All"),
    ctaHref: cmsStr(cms.exploreCtaHref, "/collections/all"),
    products: products.slice(0, 16),
  };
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

export async function getCategoryPageData(
  slug: string
): Promise<CategoryPageViewModel | null> {
  const [{ products: allProducts, rawProducts, categoryIdBySlug }, shopCategories] =
    await Promise.all([
      loadCatalogueWithCategories().catch(() => ({
        products: [] as BestSellerProductViewModel[],
        rawProducts: [] as ProductCard[],
        categoryIdBySlug: new Map<string, string>(),
        categoryNameById: new Map<string, string>(),
      })),
      getShopByCategoryData(),
    ]);

  const normalizedSlug = slug.trim().toLowerCase();
  const siblingCategories = shopCategories.categories.map((item) => ({
    slug: item.slug,
    label: item.label,
    href: item.href,
  }));

  if (normalizedSlug === "all") {
    return {
      slug: "all",
      title: "All Categories",
      productCount: allProducts.length,
      products: allProducts,
      siblingCategories,
    };
  }

  // Exact backend category slug match first
  const exactCatId = categoryIdBySlug.get(normalizedSlug);
  if (exactCatId) {
    const matchedIds = new Set(
      rawProducts.filter((p) => p.categoryId === exactCatId).map((p) => p.id)
    );
    const exactProducts = allProducts.filter((p) => matchedIds.has(p.id));
    if (exactProducts.length > 0) {
      return {
        slug: normalizedSlug,
        title: formatTitleCase(normalizedSlug),
        productCount: exactProducts.length,
        products: exactProducts,
        siblingCategories,
      };
    }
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

  const products = filtered.length > 0 ? filtered : allProducts;

  return {
    slug: normalizedSlug,
    title,
    audienceLabel,
    productCount: products.length,
    products,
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

  const siblingCategories = collectionsRes.items.map((item) => ({
    slug: item.slug,
    label: item.title,
    href: `/collections/${item.slug}`,
  }));

  if (normalizedSlug === "all") {
    return {
      slug: "all",
      title: "All Jewellery & Silverware",
      productCount: allProducts.length,
      products: allProducts,
      siblingCategories,
    };
  }

  const exactCollection = collectionsRes.items.find(
    (item) => item.slug.toLowerCase() === normalizedSlug
  );
  if (exactCollection) {
    const matchedIds = new Set(
      rawProducts
        .filter((p) => p.primaryCollectionId === exactCollection.id)
        .map((p) => p.id)
    );
    const collectionProducts = allProducts.filter((p) => matchedIds.has(p.id));
    return {
      slug: exactCollection.slug,
      title: exactCollection.title,
      productCount: collectionProducts.length,
      products: collectionProducts,
      siblingCategories,
    };
  }

  return {
    slug: normalizedSlug,
    title: formatTitleCase(normalizedSlug),
    productCount: allProducts.length,
    products: allProducts,
    siblingCategories,
  };
}
