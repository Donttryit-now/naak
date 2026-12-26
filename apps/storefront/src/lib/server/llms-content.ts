import type {
  CategorySummary,
  CollectionSummary,
  ProductCard,
} from "@silver/api-contracts";
import {
  formatInrPaise,
  formatPurityLabel,
  formatWeightMg,
} from "../config/api";
import { getContentArticleBySlug } from "../../features/content/server";
import type { ContentArticleSectionViewModel } from "../../features/content/types";
import {
  fetchAllPublicProducts,
  fetchPublicCategories,
  fetchPublicCollections,
} from "./dal/public/catalogue";

export const SITE_ORIGIN = "https://shrigaajanmaasilver.com";

const FALLBACK_CATEGORIES: ReadonlyArray<{ slug: string; name: string }> = [
  { slug: "silver-rings", name: "925 Sterling Silver Rings" },
  { slug: "silver-necklaces", name: "925 Silver Necklaces & Harams" },
  { slug: "silver-earrings", name: "925 Silver Studs & Jhumkas" },
  { slug: "pure-silverware", name: "990 & 999 Pure Silver Idols & Pooja" },
  { slug: "bracelets", name: "Bracelets & Bangles" },
  { slug: "chains", name: "Chains" },
  { slug: "anklets", name: "Foot Chains & Anklets" },
  { slug: "pendants", name: "Pendants" },
  { slug: "pooja", name: "Pooja Essentials" },
  { slug: "dining", name: "Silver Dining & Tableware" },
];

const FALLBACK_COLLECTIONS: ReadonlyArray<{
  slug: string;
  title: string;
  description: string | null;
}> = [
  {
    slug: "heritage-temple-925",
    title: "Heritage Temple 925 Collection",
    description: "Handcrafted nakshi and oxidised 925 temple jewellery.",
  },
  {
    slug: "minimalist-daily-925",
    title: "Everyday Rhodium 925",
    description: "Tarnish-resistant rhodium-plated daily wear sterling silver.",
  },
  {
    slug: "divine-collection",
    title: "Divine Collection",
    description: "Sacred silver idols, deepams, kalash sets, and pooja ware.",
  },
  {
    slug: "silver-jewellery-edit",
    title: "Silver Jewellery Edit",
    description: "Curated 925 sterling silver rings, chains, bracelets, and earrings.",
  },
];

interface LiveLlmsData {
  categories: ReadonlyArray<Pick<CategorySummary, "slug" | "name"> & { id?: string }>;
  collections: ReadonlyArray<Pick<CollectionSummary, "slug" | "title" | "description">>;
  products: ReadonlyArray<ProductCard>;
  articles: Record<string, ContentArticleSectionViewModel | null>;
}

function cleanLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function dedupeByUrl(
  items: ReadonlyArray<{ label: string; url: string; note?: string }>
): Array<{ label: string; url: string; note?: string }> {
  const seen = new Set<string>();
  const out: Array<{ label: string; url: string; note?: string }> = [];
  for (const item of items) {
    if (seen.has(item.url)) {
      continue;
    }
    seen.add(item.url);
    out.push(item);
  }
  return out;
}

function formatLinkLine(label: string, url: string, note?: string): string {
  const safeLabel = cleanLine(label);
  const safeNote = note ? cleanLine(note) : "";
  return safeNote ? `- [${safeLabel}](${url}): ${safeNote}` : `- [${safeLabel}](${url})`;
}

function formatArticleMarkdown(
  article: ContentArticleSectionViewModel | null | undefined,
  fallbackHeading: string,
  canonicalPath: string
): string[] {
  if (!article) {
    return [];
  }
  const lines: string[] = [
    `### ${cleanLine(article.title || fallbackHeading)}`,
    `Source: ${SITE_ORIGIN}${canonicalPath}`,
  ];
  if (article.subtitle) {
    lines.push("", cleanLine(article.subtitle));
  }
  for (const para of article.paragraphs) {
    const trimmed = cleanLine(para);
    if (trimmed) {
      lines.push("", trimmed);
    }
  }
  for (const section of article.sections) {
    if (section.heading) {
      lines.push("", `#### ${cleanLine(section.heading)}`);
    }
    for (const para of section.paragraphs) {
      const trimmed = cleanLine(para);
      if (trimmed) {
        lines.push("", trimmed);
      }
    }
    if (section.bullets && section.bullets.length > 0) {
      lines.push("");
      for (const bullet of section.bullets) {
        const trimmed = cleanLine(bullet);
        if (trimmed) {
          lines.push(`- ${trimmed}`);
        }
      }
    }
  }
  return lines;
}

async function loadLiveLlmsData(): Promise<LiveLlmsData> {
  const articleSlugs = [
    "about",
    "silver-guide",
    "jewellery-care",
    "policy-shipping",
    "policy-returns",
    "policy-privacy",
    "policy-terms",
  ] as const;

  const [catResult, colResult, prodResult, ...articleResults] =
    await Promise.allSettled([
      fetchPublicCategories(),
      fetchPublicCollections(),
      fetchAllPublicProducts(),
      ...articleSlugs.map((slug) => getContentArticleBySlug(slug)),
    ]);

  const categories =
    catResult.status === "fulfilled" && catResult.value.items.length > 0
      ? catResult.value.items
      : FALLBACK_CATEGORIES;

  const collections =
    colResult.status === "fulfilled" && colResult.value.items.length > 0
      ? colResult.value.items
      : FALLBACK_COLLECTIONS;

  const products =
    prodResult.status === "fulfilled" ? prodResult.value : [];

  const articles: Record<string, ContentArticleSectionViewModel | null> = {};
  articleSlugs.forEach((slug, idx) => {
    const res = articleResults[idx];
    articles[slug] = res && res.status === "fulfilled" ? res.value : null;
  });

  return { categories, collections, products, articles };
}

function formatProductSummaryLine(
  product: ProductCard,
  categoryNameById: ReadonlyMap<string, string>
): string {
  const category = categoryNameById.get(product.categoryId);
  const parts: string[] = [
    formatPurityLabel(product.purity),
    `${formatWeightMg(product.netWeightMg)} net silver`,
    `indicative ${formatInrPaise(product.indicativePrice.amountMinor)}`,
    product.inStock ? "In Stock" : "Out of Stock",
  ];
  if (category) {
    parts.unshift(category);
  }
  if (product.subtitle) {
    parts.push(cleanLine(product.subtitle));
  }
  return formatLinkLine(
    product.title,
    `${SITE_ORIGIN}/products/${product.slug}`,
    parts.join(" · ")
  );
}

export async function buildLlmsTxt(): Promise<string> {
  const { categories, collections, products } = await loadLiveLlmsData();

  const categoryNameById = new Map<string, string>();
  for (const cat of categories) {
    if ("id" in cat && cat.id) {
      categoryNameById.set(cat.id, cat.name);
    }
  }

  const categoryLinks = dedupeByUrl([
    {
      label: "All Categories",
      url: `${SITE_ORIGIN}/categories/all`,
      note: "Complete browse index for silver jewellery, pooja articles, and silverware.",
    },
    {
      label: "Silver Jewellery",
      url: `${SITE_ORIGIN}/categories/jewellery`,
      note: "925 sterling silver rings, chains, bracelets, bangles, earrings, pendants, and anklets.",
    },
    ...categories.map((cat) => ({
      label: cat.name,
      url: `${SITE_ORIGIN}/categories/${cat.slug}`,
      note: `Browse ${cat.name} at Shri Gaajanmaa Silver.`,
    })),
  ]);

  const collectionLinks = dedupeByUrl([
    {
      label: "All Collections",
      url: `${SITE_ORIGIN}/collections/all`,
      note: "Complete curated storefront catalogue with live INR pricing.",
    },
    {
      label: "Best Sellers",
      url: `${SITE_ORIGIN}/collections/best-sellers`,
      note: "Most-chosen 925 sterling silver jewellery and pure silver essentials.",
    },
    {
      label: "New Arrivals",
      url: `${SITE_ORIGIN}/collections/new-arrivals`,
      note: "Latest additions to the showroom and online catalogue.",
    },
    ...collections.map((col) => ({
      label: col.title,
      url: `${SITE_ORIGIN}/collections/${col.slug}`,
      note: col.description ?? `Curated ${col.title} collection.`,
    })),
  ]);

  const recipientLinks = [
    {
      label: "Silver Jewellery for Women",
      url: `${SITE_ORIGIN}/categories/women`,
      note: "Necklaces, harams, bangles, anklets, jhumkas, studs, and statement rings.",
    },
    {
      label: "Silver Jewellery for Men",
      url: `${SITE_ORIGIN}/categories/men`,
      note: "Chains, curb bracelets, cuffs, and matte signet rings in 925 sterling silver.",
    },
    {
      label: "Silver Jewellery for Kids",
      url: `${SITE_ORIGIN}/categories/kids`,
      note: "Lightweight anklets, bracelets, and gifting silver for children.",
    },
    {
      label: "Marriages & Bridal Silver",
      url: `${SITE_ORIGIN}/categories/marriages`,
      note: "Temple harams, bridal sets, gifting tableware, and heirloom wedding silver.",
    },
    {
      label: "Housewarming & Griha Pravesh Silver",
      url: `${SITE_ORIGIN}/categories/housewarming`,
      note: "Pure silver deepams, kalash sets, idols, bowls, tumblers, and pooja thalis.",
    },
    {
      label: "Festivals & Sacred Gifting",
      url: `${SITE_ORIGIN}/categories/festivals`,
      note: "Diwali, Dhanteras, Akshaya Tritiya, Ugadi, and festive silver essentials.",
    },
  ];

  const featuredProducts = products.slice(0, 25);

  const lines: string[] = [
    "# Shri Gaajanmaa Silver — Wholesale & Retail Silver",
    "",
    "> Shri Gaajanmaa Silver is an exclusive **wholesale and retail silver** showroom in Gopalapatnam, Visakhapatnam, Andhra Pradesh, India (https://shrigaajanmaasilver.com). Led by proprietor Manveer Singh Dewal, the store serves both individual retail shoppers and bulk / B2B wholesale buyers — offering BIS-hallmarked 925 sterling silver jewellery (HSN 7113) and 925, 990, and 999 pure silver pooja essentials, idols, and heirloom dining tableware (HSN 7114) with transparent live-rate INR pricing, GST tax invoicing, insured pan-India delivery, and a 7-day return & exchange policy.",
    "",
    "Shri Gaajanmaa Silver pairs the trust of a physical Andhra Pradesh showroom with an auditable online storefront:",
    "",
    "- **Wholesale & Retail Silver:** Direct retail purchases (online & in-store) as well as wholesale and bulk silver orders for jewellers, weddings, temples, and corporate gifting across Visakhapatnam, Andhra Pradesh, Telangana, and pan-India — contact +91 93814 27180, +91 91826 31432, shop +91 76010 52297, or care@shrigaajanmaasilver.com.",
    "- **Verified Showroom:** # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India",
    "- **Proprietor & Grievance Officer:** Manveer Singh Dewal",
    "- **Contact:** +91 93814 27180 · +91 91826 31432 · Shop: +91 76010 52297 · care@shrigaajanmaasilver.com",
    "- **Social:** Instagram @shreegajanmasilverpalace054 (https://www.instagram.com/shreegajanmasilverpalace054/)",
    "- **Purity & Hallmarking:** 925 sterling silver jewellery (HSN 7113) and 925 / 990 / 999 fine silver pooja & dining ware (HSN 7114), with BIS HUID hallmark verification records above statutory thresholds.",
    "- **Transparent Pricing Formula:** Server-calculated live Indian landed silver benchmark × exact net silver weight + making charge + applicable stone charge + 3% GST on a proper GST tax invoice (INR).",
    "- **Insured Pan-India Delivery:** Dispatched from Visakhapatnam within 2–4 business days with discreet tamper-evident packaging, pre-dispatch weight proof, and OTP handover for high-value orders (3–5 business days metro / AP / Telangana; 5–8 business days rest of India).",
    "- **Returns & Refunds:** 7-day return & exchange policy on eligible unused items (unboxing video required for transit-damage or missing-item claims). Approved refunds are issued via Razorpay within 5–7 business days after inspection.",
    "",
    "## Brand Story, Purity & Care",
    "",
    formatLinkLine(
      "About Shri Gaajanmaa Silver & Contact",
      `${SITE_ORIGIN}/about`,
      "Showroom heritage, wholesale & retail service, Visakhapatnam address, phone numbers, and email."
    ),
    formatLinkLine(
      "Contact Us",
      `${SITE_ORIGIN}/contact`,
      "Direct showroom address, phone numbers, support email, wholesale enquiries, and grievance officer."
    ),
    formatLinkLine(
      "Silver Purity & Hallmark Guide",
      `${SITE_ORIGIN}/silver-guide`,
      "925 vs 990 vs 999 purity grades, BIS HUID hallmarking, HSN 7113/7114, and live-rate pricing formula."
    ),
    formatLinkLine(
      "Silver Jewellery Care Guide",
      `${SITE_ORIGIN}/jewellery-care`,
      "Daily wear, anti-tarnish storage, cleaning tips, and in-store polishing in Gopalapatnam."
    ),
    "",
    "## Shop by Category",
    "",
    ...categoryLinks.map((item) => formatLinkLine(item.label, item.url, item.note)),
    "",
    "## Curated Collections",
    "",
    ...collectionLinks.map((item) => formatLinkLine(item.label, item.url, item.note)),
    "",
    "## Shop by Recipient & Occasion",
    "",
    ...recipientLinks.map((item) => formatLinkLine(item.label, item.url, item.note)),
  ];

  if (featuredProducts.length > 0) {
    lines.push(
      "",
      "## Featured Live Catalogue",
      "",
      "Indicative prices below reflect the live server-calculated Indian silver rate snapshot and exclude checkout-time delivery options if any. Visit each product page for exact current pricing and stock.",
      "",
      ...featuredProducts.map((product) =>
        formatProductSummaryLine(product, categoryNameById)
      )
    );
  }

  lines.push(
    "",
    "## Policies & Customer Trust",
    "",
    formatLinkLine(
      "Shipping & Delivery Policy",
      `${SITE_ORIGIN}/policies/shipping`,
      "Insured pan-India dispatch, tamper-evident seals, pre-dispatch weight proof, and OTP handover."
    ),
    formatLinkLine(
      "Returns, Cancellation & Refund Policy",
      `${SITE_ORIGIN}/policies/returns`,
      "Pre-dispatch cancellation, 7-day returns/exchanges, unboxing video rule, and Razorpay refund timelines."
    ),
    formatLinkLine(
      "Privacy Policy",
      `${SITE_ORIGIN}/policies/privacy`,
      "Data protection under India's IT Act 2000 & DPDP Act 2023, Razorpay payment security, and Grievance Officer."
    ),
    formatLinkLine(
      "Terms of Service",
      `${SITE_ORIGIN}/policies/terms`,
      "Live-rate silver pricing, artisanal weight notes, GST invoicing, and Visakhapatnam jurisdiction."
    ),
    "",
    "## Optional",
    "",
    formatLinkLine(
      "Full Store & Catalogue Reference (llms-full.txt)",
      `${SITE_ORIGIN}/llms-full.txt`,
      "Complete brand story, purity & care guides, full policy summaries, complete live SKU index, and buyer Q&A."
    ),
    formatLinkLine(
      "XML Sitemap",
      `${SITE_ORIGIN}/sitemap.xml`,
      "Machine-readable index of all public pages, categories, collections, and active product URLs."
    ),
    ""
  );

  return lines.join("\n");
}

export async function buildLlmsFullTxt(): Promise<string> {
  const { categories, collections, products, articles } =
    await loadLiveLlmsData();

  const categoryNameById = new Map<string, string>();
  for (const cat of categories) {
    if ("id" in cat && cat.id) {
      categoryNameById.set(cat.id, cat.name);
    }
  }

  const lines: string[] = [
    "# Shri Gaajanmaa Silver — Complete Store & Catalogue Reference",
    "",
    "> Canonical source: https://shrigaajanmaasilver.com · Summary index: https://shrigaajanmaasilver.com/llms.txt · Exclusive Wholesale & Retail Silver Showroom in Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India.",
    "",
    "## 1. Quick Verified Facts",
    "",
    "- **Trade Name:** Shri Gaajanmaa Silver (Exclusive Silver Showroom — Wholesale & Retail)",
    "- **Business Model:** Wholesale & Retail Silver Showroom (serving individual retail buyers, bridal/festive families, temple committees, corporate gifting, and B2B wholesale buyers across India)",
    "- **Website:** https://shrigaajanmaasilver.com",
    "- **Proprietor & Grievance Officer:** Manveer Singh Dewal",
    "- **Showroom Address:** # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India",
    "- **Phone Numbers:** +91 93814 27180 · +91 91826 31432 · Shop: +91 76010 52297",
    "- **Email:** care@shrigaajanmaasilver.com",
    "- **Instagram:** https://www.instagram.com/shreegajanmasilverpalace054/ (@shreegajanmasilverpalace054)",
    "- **Primary Offerings:** 925 sterling silver jewellery (HSN 7113); 925, 990, and 999 pure silver pooja essentials, idols, and heirloom dining tableware (HSN 7114)",
    "- **Pricing Currency & Tax:** INR, live Indian landed silver benchmark × verified net silver weight + making charge + stone charge (if applicable) + 3% GST invoice",
    "- **Payment Gateway:** Razorpay (UPI, credit/debit cards, net banking); cards/UPI PINs never stored by the store",
    "- **Delivery Coverage:** Insured pan-India domestic shipping only (dispatched from Visakhapatnam)",
    "- **Returns & Exchanges:** 7 calendar days for eligible unused items (custom/engraved/bulk orders excluded unless damaged/defective)",
    "- **Legal Jurisdiction:** Courts in Visakhapatnam, Andhra Pradesh, India (DPDP Act 2023 & IT Act 2000 compliant)",
    "",
    "## 2. Brand Story & Showroom Directory",
    "",
    ...formatArticleMarkdown(
      articles["about"],
      "About Shri Gaajanmaa Silver",
      "/about"
    ),
    "",
    "## 3. Silver Purity, BIS Hallmarking & Care Guides",
    "",
    ...formatArticleMarkdown(
      articles["silver-guide"],
      "Silver Purity & Hallmark Guide",
      "/silver-guide"
    ),
    "",
    ...formatArticleMarkdown(
      articles["jewellery-care"],
      "Silver Jewellery Care",
      "/jewellery-care"
    ),
    "",
    "## 4. Policies: Shipping, Returns, Privacy & Terms",
    "",
    ...formatArticleMarkdown(
      articles["policy-shipping"],
      "Shipping & Delivery Policy",
      "/policies/shipping"
    ),
    "",
    ...formatArticleMarkdown(
      articles["policy-returns"],
      "Returns, Cancellation & Refund Policy",
      "/policies/returns"
    ),
    "",
    ...formatArticleMarkdown(
      articles["policy-privacy"],
      "Privacy Policy",
      "/policies/privacy"
    ),
    "",
    ...formatArticleMarkdown(
      articles["policy-terms"],
      "Terms of Service",
      "/policies/terms"
    ),
    "",
    "## 5. Categories & Collections Directory",
    "",
    "### Categories",
    "",
    ...categories.map((cat) =>
      formatLinkLine(cat.name, `${SITE_ORIGIN}/categories/${cat.slug}`)
    ),
    "",
    "### Curated Collections",
    "",
    ...collections.map((col) =>
      formatLinkLine(
        col.title,
        `${SITE_ORIGIN}/collections/${col.slug}`,
        col.description ?? undefined
      )
    ),
  ];

  if (products.length > 0) {
    lines.push(
      "",
      `## 6. Complete Live Active Product Catalogue (${products.length} items)`,
      "",
      "Prices are live server-calculated indicative INR totals based on current Indian silver rates and net silver weight.",
      "",
      ...products.map((product) =>
        formatProductSummaryLine(product, categoryNameById)
      )
    );
  }

  lines.push(
    "",
    "## 7. Frequently Asked Buyer Questions (Factual Q&A)",
    "",
    "### Where can I buy BIS hallmarked 925 sterling silver jewellery in Visakhapatnam?",
    "Visit Shri Gaajanmaa Silver at # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India, or browse online at https://shrigaajanmaasilver.com. Both wholesale and retail buyers are served with GST tax invoicing.",
    "",
    "### Does Shri Gaajanmaa Silver deliver 925 silver jewellery and pooja ware across India?",
    "Yes. All online orders placed on https://shrigaajanmaasilver.com are dispatched from Visakhapatnam via insured domestic couriers with discreet tamper-evident packaging, pre-dispatch weight verification, and OTP handover for high-value deliveries. Typical timelines are 2–4 business days to dispatch, 3–5 business days for metro / Andhra Pradesh / Telangana cities, and 5–8 business days for the rest of India.",
    "",
    "### What silver purities does Shri Gaajanmaa Silver sell?",
    "Ornamental jewellery (rings, chains, necklaces, harams, bangles, bracelets, earrings, pendants, and anklets) is crafted in 925 sterling silver (92.5% pure, HSN 7113). Sacred pooja essentials, idols, deepams, kalash sets, and heirloom dining tableware are offered in 925, 990, and 999 silver (HSN 7114). Pieces above the statutory threshold carry BIS HUID hallmark verification records.",
    "",
    "### How is pricing calculated on shrigaajanmaasilver.com?",
    "Prices are calculated transparently on the server using the current Indian landed silver benchmark multiplied by exact net silver weight, plus making charges, any stone charges, and 3% GST as reflected on the tax invoice.",
    "",
    "### Does Shri Gaajanmaa Silver accept wholesale and bulk silver orders?",
    "Yes. Shri Gaajanmaa Silver operates as both a wholesale and retail showroom. For bulk, wedding, temple, or corporate gifting orders, contact Manveer Singh Dewal at +91 93814 27180, +91 91826 31432, shop +91 76010 52297, or care@shrigaajanmaasilver.com. Customised or bulk orders typically require 5–10 business days lead time.",
    "",
    "### What is the return, cancellation, and refund policy?",
    "Orders can be cancelled before dispatch by emailing care@shrigaajanmaasilver.com or calling +91 93814 27180 / +91 76010 52297. Eligible unused items may be returned or exchanged within 7 calendar days of delivery (a continuous, unedited unboxing video showing the intact tamper-evident seal is required for transit-damage or missing-item claims). Once inspected (within 2 business days of receipt), approved refunds are initiated immediately via Razorpay and typically reflect within 5–7 business days.",
    "",
    "### How should I clean and store 925 sterling silver jewellery?",
    "Keep pieces away from perfumes, soaps, lotions, swimming pools, and harsh chemicals. Wipe gently with a soft microfibre cloth after wear and store each item separately in an airtight anti-tarnish pouch. For oxidised or stone-studded jewellery, avoid abrasive dips and visit the Gopalapatnam showroom for professional cleaning.",
    ""
  );

  return lines.join("\n");
}
