import type { CmsContentBlockDto } from "@silver/api-contracts";
import { resolveMediaUrl } from "../../lib/config/api";
import { fetchPublicContentMap } from "../../lib/server/dal/public/content";
import type {
  AnnouncementBarViewModel,
  ContentArticleSectionViewModel,
  ContentArticleSubsectionViewModel,
  EditorialSplitPanelViewModel,
  EditorialSplitViewModel,
  FeatureBannerViewModel,
  HeroSectionViewModel,
  HomeLayoutSectionEntry,
  HomeProductShelfKey,
  HomeSectionKind,
  SiteChromeViewModel,
  SiteContactCardViewModel,
  SiteFooterColumn,
  SiteFooterConfig,
  SiteFooterLink,
  SiteHeaderConfig,
} from "./types";

function str(val: unknown, fallback: string): string {
  return typeof val === "string" && val.trim().length > 0 ? val : fallback;
}

const ARTICLE_DEFAULTS: Record<string, ContentArticleSectionViewModel> = {
  about: {
    slug: "about",
    eyebrow: "Shri Gaajanmaa Silver",
    title: "About Shri Gaajanmaa Silver",
    subtitle:
      "Exclusive Silver Showroom — Wholesale & Retail, Gopalapatnam, Visakhapatnam.",
    lastUpdated: "December 2026",
    paragraphs: [
      "Shri Gaajanmaa Silver is an exclusive silver showroom based in Gopalapatnam, Visakhapatnam, Andhra Pradesh, serving wholesale and retail customers across India. Led by proprietor Manveer Singh Dewal, we specialise in hallmarked 925 sterling silver jewellery (HSN 7113), sacred pooja essentials, and heirloom dining tableware (HSN 7114) with transparent live-rate pricing and GST tax invoicing.",
    ],
    sections: [
      {
        heading: "Our Showroom & Heritage",
        paragraphs: [
          "From delicate everyday chains, bangles, anklets, and rings to bridal jewellery, idols, deepams, kalash sets, and ceremonial dining platters, every item is weighed accurately and priced transparently against live Indian silver rates.",
        ],
        bullets: [
          "Trade Name: Shri Gaajanmaa Silver (Exclusive Silver Showroom — Wholesale & Retail)",
          "Proprietor: Manveer Singh Dewal",
          "Address: # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India",
          "Phone: +91 93814 27180 · +91 91826 31432 · Shop: +91 76010 52297",
          "Email: care@shrigaajanmaasilver.com · Instagram: @shreegajanmasilverpalace054",
        ],
      },
      {
        heading: "Online & In-Store Commitment",
        paragraphs: [
          "Every online order is packed under tamper-evident security seals with weight verification and dispatched via insured logistics. Customers are always welcome to inspect pieces in person at our Visakhapatnam showroom or reach our support team directly by phone or email.",
        ],
      },
    ],
    showContactCard: true,
  },
  contact: {
    slug: "contact",
    eyebrow: "Contact Us",
    title: "Contact Shri Gaajanmaa Silver",
    subtitle:
      "Exclusive Silver Showroom — Wholesale & Retail · Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh.",
    lastUpdated: "December 2026",
    paragraphs: [
      "Reach Shri Gaajanmaa Silver directly for online order support, wholesale & bulk silver enquiries, bridal & temple orders, returns, exchanges, or grievance resolution. Visit our Gopalapatnam showroom in Visakhapatnam or connect with us by phone or email.",
    ],
    sections: [
      {
        heading: "Showroom Address & Direct Contact",
        paragraphs: [
          "All online orders are dispatched from and inspected at our main showroom in Gopalapatnam, Visakhapatnam.",
        ],
        bullets: [
          "Trade Name: Shri Gaajanmaa Silver (Exclusive Silver Showroom — Wholesale & Retail)",
          "Proprietor & Grievance Officer: Manveer Singh Dewal",
          "Address: # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India",
          "Cell: +91 93814 27180 · Alternate: +91 91826 31432 · Shop: +91 76010 52297",
          "Email: care@shrigaajanmaasilver.com",
          "Instagram: @shreegajanmasilverpalace054",
        ],
      },
      {
        heading: "Order Support, Wholesale & Grievance Redressal",
        paragraphs: [
          "For order tracking, pre-dispatch cancellations, or 7-day return & exchange requests, please include your order number and email care@shrigaajanmaasilver.com or call +91 93814 27180 / +91 76010 52297.",
          "For wholesale, wedding, temple, or corporate bulk silver enquiries, reach proprietor Manveer Singh Dewal directly at +91 93814 27180 or +91 91826 31432.",
        ],
      },
    ],
    showContactCard: true,
  },
  "silver-guide": {
    slug: "silver-guide",
    eyebrow: "Guide",
    title: "Silver Purity & Hallmark Guide",
    subtitle:
      "Understanding 925 sterling silver, 990 and 999 fine silver, BIS hallmarking, and transparent live-rate pricing.",
    lastUpdated: "December 2026",
    paragraphs: [
      "All Shri Gaajanmaa Silver jewellery is crafted in hallmarked 925 sterling silver (HSN 7113), while sacred pooja articles and heirloom dining tableware are offered in 925, 990, and 999 silver (HSN 7114). Every piece above the statutory threshold carries a BIS HUID hallmark verification record.",
    ],
    sections: [
      {
        heading: "Purity Grades We Offer",
        paragraphs: [
          "925 Sterling Silver contains 92.5% pure silver alloyed for durability in daily-wear rings, chains, bracelets, bangles, earrings, and anklets.",
          "990 & 999 Fine Silver are reserved for sacred pooja articles, idols, deepams, kalash sets, and ceremonial silverware.",
        ],
        bullets: [
          "925 Sterling Silver — 92.5% purity (ornaments & everyday jewellery)",
          "990 Pure Silver — 99.0% purity (pooja & gifting articles)",
          "999 Fine Silver — 99.9% purity (ceremonial & temple silverware)",
        ],
      },
      {
        heading: "Transparent Live-Rate Pricing",
        paragraphs: [
          "Every price displayed on shrigaajanmaasilver.com is calculated on our server using the current Indian landed silver benchmark multiplied by exact net silver weight, plus making charges, applicable stone charges, and 3% GST as specified on your tax invoice.",
        ],
      },
    ],
    showContactCard: true,
  },
  "jewellery-care": {
    slug: "jewellery-care",
    eyebrow: "Care Guide",
    title: "Silver Jewellery Care",
    subtitle:
      "Simple steps to preserve the natural lustre and finish of your sterling silver jewellery and pooja silverware.",
    lastUpdated: "December 2026",
    paragraphs: [
      "Store your silver jewellery and pooja articles in an airtight pouch or soft cloth box away from direct moisture, perfumes, soaps, and harsh household chemicals. Gently wipe with a soft microfibre cloth after wear to preserve its natural shine.",
    ],
    sections: [
      {
        heading: "Daily Wear & Storage",
        paragraphs: [
          "Natural tarnishing occurs slowly when silver reacts with humidity or sulphur in the air. Proper storage keeps pieces bright for years.",
        ],
        bullets: [
          "Put jewellery on last — after perfumes, hairspray, and lotions have dried.",
          "Remove silver rings, chains, and bracelets before swimming, bathing, or heavy workouts.",
          "Store each piece separately in a zipped anti-tarnish pouch to avoid scratches.",
        ],
      },
      {
        heading: "Cleaning & Showroom Polishing",
        paragraphs: [
          "Clean lightly tarnished pieces with lukewarm water, mild soap, and a soft microfibre cloth. Pat completely dry before storing. For oxidised or stone-studded jewellery, avoid abrasive dips and visit our Gopalapatnam showroom for professional cleaning.",
        ],
      },
    ],
    showContactCard: true,
  },
  "policy-shipping": {
    slug: "policy-shipping",
    eyebrow: "Policy",
    title: "Shipping & Delivery Policy",
    subtitle:
      "Insured pan-India dispatch with tamper-evident packaging and OTP-verified handover.",
    lastUpdated: "December 2026",
    paragraphs: [
      "All online orders placed on shrigaajanmaasilver.com are dispatched from Shri Gaajanmaa Silver, # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh. Because silver is a precious metal, every parcel is fully insured in transit and packed with tamper-evident security seals.",
    ],
    sections: [
      {
        heading: "Dispatch & Delivery Timelines",
        paragraphs: [
          "In-stock silver jewellery, pooja articles, and silverware are quality-checked, weighed, hallmarked (where applicable), and dispatched within 2 to 4 business days of payment confirmation. Customised or bulk wholesale orders may require 5 to 10 business days, communicated prior to confirmation.",
        ],
        bullets: [
          "Metro & Andhra Pradesh / Telangana cities: 3 to 5 business days after dispatch",
          "Rest of India serviceable pincodes: 5 to 8 business days after dispatch",
          "International shipping: Currently India-only via insured domestic courier partners",
        ],
      },
      {
        heading: "Packaging, Tracking & Delivery Security",
        paragraphs: [
          "Every parcel uses discreet, unbranded outer packaging with a tamper-evident seal and recorded pre-dispatch weight proof. A tracking link is emailed to you upon dispatch. High-value deliveries require recipient OTP verification at handover — please inspect the outer seal before accepting delivery and do not accept a visibly tampered package.",
        ],
      },
    ],
    showContactCard: true,
  },
  "policy-returns": {
    slug: "policy-returns",
    eyebrow: "Policy",
    title: "Returns, Cancellation & Refund Policy",
    subtitle:
      "Transparent cancellation, 7-day return & exchange terms, and Razorpay refund timelines.",
    lastUpdated: "December 2026",
    paragraphs: [
      "At Shri Gaajanmaa Silver, customer trust comes first. Because silver pricing fluctuates daily with bullion rates and jewellery requires hygiene and weight verification, all cancellations, returns, exchanges, and refunds follow the clear terms below.",
    ],
    sections: [
      {
        heading: "Order Cancellation",
        paragraphs: [
          "Orders may be cancelled before dispatch by emailing care@shrigaajanmaasilver.com or calling +91 93814 27180 / +91 76010 52297 with your order number. Once a parcel has been packed, sealed, and handed to the insured courier partner, it cannot be cancelled in transit and will follow the return policy upon delivery.",
        ],
      },
      {
        heading: "7-Day Returns & Exchanges",
        paragraphs: [
          "Eligible unused items may be returned or exchanged within 7 calendar days of delivery, subject to quality and weight verification at our Gopalapatnam showroom.",
        ],
        bullets: [
          "A continuous, unedited unboxing video clearly showing the intact tamper-evident seal and product is mandatory for transit-damage or missing-item claims.",
          "Items must be unused, undamaged, with original tags, hallmark certificate, gift box, and GST invoice enclosed.",
          "Customised, engraved, resized, or specially commissioned bulk wholesale orders are non-returnable unless received damaged or defective.",
        ],
      },
      {
        heading: "Refund Processing Timeline (Razorpay)",
        paragraphs: [
          "Once your returned parcel is received and passes weight, purity, and quality inspection (within 2 business days of receipt), approved refunds are initiated immediately to the original payment method via Razorpay. Funds typically reflect in your bank account, card statement, or UPI app within 5 to 7 business days depending on your bank.",
        ],
      },
    ],
    showContactCard: true,
  },
  "policy-privacy": {
    slug: "policy-privacy",
    eyebrow: "Policy",
    title: "Privacy Policy",
    subtitle:
      "How Shri Gaajanmaa Silver collects, encrypts, and protects your personal data under Indian law (DPDP Act 2023).",
    lastUpdated: "December 2026",
    paragraphs: [
      "Shri Gaajanmaa Silver respects your privacy and complies with India's Information Technology Act, 2000 and Digital Personal Data Protection (DPDP) Act, 2023. This policy explains what information we collect when you browse shrigaajanmaasilver.com, place an order, or contact our Visakhapatnam showroom.",
    ],
    sections: [
      {
        heading: "Information We Collect",
        paragraphs: [
          "We collect only the information required to process, invoice, insure, and deliver your silver orders and provide customer support.",
        ],
        bullets: [
          "Contact & account details: name, email address, phone number, and login verification records",
          "Delivery & invoicing details: shipping address, pincode, optional GSTIN, and PAN where required by Indian tax law for high-value precious metal purchases",
          "Order & communication history: items purchased, tracking updates, return inspection records, and support emails",
        ],
      },
      {
        heading: "Payment Security & Data Protection",
        paragraphs: [
          "Online payments are processed securely by RBI-authorised payment aggregators (Razorpay). We never store your credit/debit card numbers, CVV, UPI PIN, or net-banking passwords on our servers. Sensitive personal data such as addresses and PAN references are encrypted at rest with strict access controls.",
        ],
      },
      {
        heading: "Grievance Officer & Data Requests",
        paragraphs: [
          "We do not sell or rent your personal data to third parties. Data is shared strictly with essential service partners (payment gateway, insured courier, email delivery, and statutory tax authorities). To request access, correction, or deletion of your personal data, contact our Grievance Officer: Manveer Singh Dewal at care@shrigaajanmaasilver.com or +91 93814 27180.",
        ],
      },
    ],
    showContactCard: true,
  },
  "policy-terms": {
    slug: "policy-terms",
    eyebrow: "Policy",
    title: "Terms of Service",
    subtitle:
      "Terms governing purchases, live-rate silver pricing, hallmarking, and jurisdiction for Shri Gaajanmaa Silver.",
    lastUpdated: "December 2026",
    paragraphs: [
      "By accessing or placing an order on https://shrigaajanmaasilver.com, you agree to these Terms of Service with Shri Gaajanmaa Silver (# 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India).",
    ],
    sections: [
      {
        heading: "Products, Weights & Live Silver Pricing",
        paragraphs: [
          "All product prices are displayed in Indian Rupees (INR) inclusive of applicable taxes where indicated. Jewellery and silverware weights may have minor artisanal variance inherent to handcrafted silver; final billing and GST tax invoices (3% GST, HSN 7113 / 7114) reflect the verified net silver weight and rate snapshot locked at checkout.",
        ],
        bullets: [
          "Silver jewellery is crafted in 925 sterling silver; pooja and dining articles are crafted in 925, 990, or 999 silver as listed on the product page.",
          "Orders are subject to stock availability and successful payment capture verified by our payment gateway.",
          "Shri Gaajanmaa Silver reserves the right to cancel and fully refund any order affected by an obvious pricing error or stock exhaustion.",
        ],
      },
      {
        heading: "Limitation of Liability & Intellectual Property",
        paragraphs: [
          "All photographs, descriptions, designs, and brand assets on shrigaajanmaasilver.com belong to Shri Gaajanmaa Silver and may not be reproduced without written consent. Our liability for any order is limited to the invoice value paid for that order.",
        ],
      },
      {
        heading: "Governing Law & Dispute Resolution",
        paragraphs: [
          "These terms are governed by the laws of India. Any dispute arising out of online orders or showroom purchases shall be subject to the exclusive jurisdiction of the competent courts in Visakhapatnam, Andhra Pradesh.",
        ],
      },
    ],
    showContactCard: true,
  },
};

const BUILT_IN_RELATED_LINKS: Array<{ href: string; label: string }> = [
  { href: "/about", label: "About & Contact" },
  { href: "/silver-guide", label: "Silver Guide" },
  { href: "/jewellery-care", label: "Jewellery Care" },
  { href: "/policies/shipping", label: "Shipping & Delivery" },
  { href: "/policies/returns", label: "Returns & Refunds" },
  { href: "/policies/privacy", label: "Privacy Policy" },
  { href: "/policies/terms", label: "Terms of Service" },
];

const BUILT_IN_POLICY_BLOCK_SLUGS = new Set([
  "policy-shipping",
  "policy-returns",
  "policy-privacy",
  "policy-terms",
]);

function buildDynamicRelatedLinks(
  map: Map<string, CmsContentBlockDto>
): Array<{ href: string; label: string }> {
  const links = [...BUILT_IN_RELATED_LINKS];
  for (const [key, b] of map.entries()) {
    if (!key.startsWith("policy-") || BUILT_IN_POLICY_BLOCK_SLUGS.has(key)) {
      continue;
    }
    const routeSlug = key.slice("policy-".length);
    if (!routeSlug) continue;
    links.push({
      href: `/policies/${routeSlug}`,
      label: b.title || routeSlug,
    });
  }
  return links;
}

function parseArticleSubsections(
  rawSections: unknown
): ContentArticleSubsectionViewModel[] {
  if (!Array.isArray(rawSections)) return [];
  const parsed: ContentArticleSubsectionViewModel[] = [];
  for (const item of rawSections) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const heading = typeof obj.heading === "string" ? obj.heading.trim() : "";
    if (!heading) continue;
    const paragraphs = Array.isArray(obj.paragraphs)
      ? obj.paragraphs.filter(
          (x): x is string => typeof x === "string" && x.trim().length > 0
        )
      : [];
    const bullets = Array.isArray(obj.bullets)
      ? obj.bullets.filter(
          (x): x is string => typeof x === "string" && x.trim().length > 0
        )
      : undefined;
    const rawImg =
      typeof obj.imageSrc === "string" ? obj.imageSrc.trim() : "";
    const resolvedImg = rawImg ? resolveMediaUrl(rawImg) : undefined;
    const imageAlt =
      typeof obj.imageAlt === "string" && obj.imageAlt.trim().length > 0
        ? obj.imageAlt.trim()
        : heading;
    parsed.push({
      heading,
      paragraphs,
      ...(bullets && bullets.length > 0 ? { bullets } : {}),
      ...(resolvedImg ? { imageSrc: resolvedImg, imageAlt } : {}),
    });
  }
  return parsed;
}

const DEFAULT_SITE_CONTACT_CARD: SiteContactCardViewModel = {
  heading: "Shri Gaajanmaa Silver — Showroom & Grievance Contact",
  tradeName: "Shri Gaajanmaa Silver",
  tradeSubtitle: "Exclusive Silver Showroom (Wholesale & Retail)",
  proprietor: "Manveer Singh Dewal",
  addressLines: [
    "# 10-168, Beside Kumar Shirts, Main Road,",
    "Gopalapatnam, Visakhapatnam - 530027,",
    "Andhra Pradesh, India",
  ],
  cellPhone: "+91 93814 27180",
  altPhone: "+91 91826 31432",
  shopPhone: "+91 76010 52297",
  email: "care@shrigaajanmaasilver.com",
  social: "Instagram: @shreegajanmasilverpalace054",
};

function parseSiteContactCard(
  block: CmsContentBlockDto | undefined
): SiteContactCardViewModel {
  if (!block) {
    return DEFAULT_SITE_CONTACT_CARD;
  }
  const p = block.payload ?? {};
  const strOrEmpty = (val: unknown, fallback: string) =>
    typeof val === "string" ? val.trim() : fallback;
  const rawAddress =
    typeof p.address === "string"
      ? p.address
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.length > 0)
      : DEFAULT_SITE_CONTACT_CARD.addressLines;

  return {
    heading: str(p.heading, DEFAULT_SITE_CONTACT_CARD.heading),
    tradeName: str(p.tradeName, DEFAULT_SITE_CONTACT_CARD.tradeName),
    tradeSubtitle: strOrEmpty(
      p.tradeSubtitle,
      DEFAULT_SITE_CONTACT_CARD.tradeSubtitle
    ),
    proprietor: str(p.proprietor, DEFAULT_SITE_CONTACT_CARD.proprietor),
    addressLines: rawAddress,
    cellPhone: strOrEmpty(p.cellPhone, DEFAULT_SITE_CONTACT_CARD.cellPhone),
    altPhone: strOrEmpty(p.altPhone, DEFAULT_SITE_CONTACT_CARD.altPhone),
    shopPhone: strOrEmpty(p.shopPhone, DEFAULT_SITE_CONTACT_CARD.shopPhone),
    email: strOrEmpty(p.email, DEFAULT_SITE_CONTACT_CARD.email),
    social: strOrEmpty(p.social, DEFAULT_SITE_CONTACT_CARD.social),
  };
}

export async function getContentArticleBySlug(
  slug: string
): Promise<ContentArticleSectionViewModel | null> {
  const def = ARTICLE_DEFAULTS[slug];
  const map = await fetchPublicContentMap();
  const block = map.get(slug);
  const relatedLinks = buildDynamicRelatedLinks(map);
  const contactCard = parseSiteContactCard(map.get("site-contact"));

  if (!def) {
    if (!block) {
      return null;
    }
    const p = block.payload ?? {};
    const defaultEyebrow =
      block.sectionType === "POLICY_PAGE"
        ? "Policy"
        : block.sectionType === "PURITY_GUIDE"
          ? "Guide"
          : "Information";
    const bodyLines =
      typeof p.body === "string"
        ? p.body
            .split("\n")
            .map((line) => line.trim())
            .filter((line) => line.length > 0)
        : [];
    const rawHeroImg =
      typeof p.heroImageSrc === "string" ? p.heroImageSrc.trim() : "";
    const heroImageSrc = rawHeroImg ? resolveMediaUrl(rawHeroImg) : undefined;
    const heroImageAlt =
      typeof p.heroImageAlt === "string" && p.heroImageAlt.trim().length > 0
        ? p.heroImageAlt.trim()
        : block.title;

    return {
      slug,
      eyebrow: str(p.eyebrow, defaultEyebrow),
      title: str(block.title, slug),
      subtitle: str(p.subtitle, ""),
      lastUpdated: str(p.lastUpdated, "December 2026"),
      ...(heroImageSrc ? { heroImageSrc, heroImageAlt } : {}),
      paragraphs: bodyLines,
      sections: parseArticleSubsections(p.sections),
      showContactCard:
        typeof p.showContactCard === "boolean" ? p.showContactCard : true,
      contactCard,
      relatedLinks,
    };
  }

  if (!block) {
    return {
      ...def,
      contactCard,
      relatedLinks,
    };
  }

  const p = block.payload ?? {};
  const bodyLines =
    typeof p.body === "string"
      ? p.body
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.length > 0)
      : [];
  const parsedSections = parseArticleSubsections(p.sections);
  const rawHeroImg =
    typeof p.heroImageSrc === "string" ? p.heroImageSrc.trim() : "";
  const heroImageSrc = rawHeroImg ? resolveMediaUrl(rawHeroImg) : undefined;
  const heroImageAlt =
    typeof p.heroImageAlt === "string" && p.heroImageAlt.trim().length > 0
      ? p.heroImageAlt.trim()
      : str(block.title, def.title);

  return {
    ...def,
    eyebrow: str(p.eyebrow, def.eyebrow),
    title: str(block.title, def.title),
    subtitle: str(p.subtitle, def.subtitle),
    lastUpdated: str(p.lastUpdated, def.lastUpdated),
    ...(heroImageSrc ? { heroImageSrc, heroImageAlt } : {}),
    paragraphs: bodyLines.length > 0 ? bodyLines : def.paragraphs,
    sections: parsedSections.length > 0 ? parsedSections : def.sections,
    showContactCard:
      typeof p.showContactCard === "boolean"
        ? p.showContactCard
        : def.showContactCard,
    contactCard,
    relatedLinks,
  };
}

const DEFAULT_HOME_LAYOUT: HomeLayoutSectionEntry[] = [
  { id: "sec-hero", kind: "hero", slug: "home-hero", label: "Hero Banner", visible: true },
  { id: "sec-categories", kind: "categories", slug: "home-categories", label: "Shop by Category", visible: true },
  { id: "sec-best-sellers", kind: "product-shelf", slug: "home-merchandising", shelfKey: "bestSellers", label: "Best Sellers", visible: true },
  { id: "sec-editorial-split", kind: "editorial-split", slug: "home-editorial-split", label: "Editorial Split Showcase", visible: true },
  { id: "sec-new-arrivals", kind: "product-shelf", slug: "home-merchandising", shelfKey: "newArrivals", label: "New Arrivals", visible: true },
  { id: "sec-gender", kind: "gender", slug: "home-gender", label: "Shop by Gender", visible: true },
  { id: "sec-occasion", kind: "occasion", slug: "home-occasion", label: "Shop by Occasion", visible: true },
  { id: "sec-explore", kind: "product-shelf", slug: "home-merchandising", shelfKey: "explore", label: "Explore Collection", visible: true },
];

const VALID_HOME_SECTION_KINDS = new Set<HomeSectionKind>([
  "hero",
  "categories",
  "product-shelf",
  "editorial-split",
  "gender",
  "occasion",
  "feature-banner",
  "showcase-grid",
]);

const VALID_SHELF_KEYS = new Set<HomeProductShelfKey>([
  "bestSellers",
  "newArrivals",
  "explore",
]);

const DEFAULT_HERO_DATA: HeroSectionViewModel = {
  id: "home-primary",
  heading: "925 Sterling Silver Collection",
  subheading: "Handcrafted silver jewellery for everyday elegance",
  ctaLabel: "Shop Now",
  ctaHref: "/collections/all",
  imageSrc: "/images/hero-banner.jpg",
  imageAlt: "Handcrafted 925 sterling silver jewellery showcase",
};

const DEFAULT_EDITORIAL_PANELS: EditorialSplitPanelViewModel[] = [
  {
    id: "divine-collection",
    heading: "Divine Collection",
    ctaLabel: "Shop",
    ctaHref: "/collections/divine-collection",
    imageSrc: "/images/divine-collection.jpg",
    imageAlt: "Divine 925 pure silver sacred idols and pooja collection",
  },
  {
    id: "silver-jewellery-edit",
    heading: "Silver Jewellery Edit",
    ctaLabel: "Shop",
    ctaHref: "/collections/silver-jewellery-edit",
    imageSrc: "/images/silver-jewellery-edit.jpg",
    imageAlt: "Curated 925 sterling silver jewellery edit",
  },
];

export async function getHomeLayoutConfig(
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<HomeLayoutSectionEntry[]> {
  const map = providedMap ?? (await fetchPublicContentMap());
  const block = map.get("home-layout");
  if (!block) {
    return DEFAULT_HOME_LAYOUT;
  }
  const rawSections = block.payload?.sections;
  if (!Array.isArray(rawSections)) {
    return DEFAULT_HOME_LAYOUT;
  }

  const parsed: HomeLayoutSectionEntry[] = [];
  for (const item of rawSections) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" ? obj.id.trim() : "";
    const slug = typeof obj.slug === "string" ? obj.slug.trim() : "";
    const kind = obj.kind as HomeSectionKind;
    if (!id || !slug || !VALID_HOME_SECTION_KINDS.has(kind)) continue;
    const label = str(obj.label, slug);
    const visible = obj.visible !== false;
    const shelfKey =
      typeof obj.shelfKey === "string" &&
      VALID_SHELF_KEYS.has(obj.shelfKey as HomeProductShelfKey)
        ? (obj.shelfKey as HomeProductShelfKey)
        : undefined;
    parsed.push({
      id,
      kind,
      slug,
      label,
      visible,
      ...(shelfKey ? { shelfKey } : {}),
    });
  }
  return parsed;
}

export async function getHomeAnnouncementContent(
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<AnnouncementBarViewModel | null> {
  const map = providedMap ?? (await fetchPublicContentMap());
  const block = map.get("home-announcement");
  if (!block) {
    return null;
  }
  const p = block.payload ?? {};
  if (p.enabled !== true) {
    return null;
  }
  const text = typeof p.text === "string" ? p.text.trim() : "";
  if (!text) {
    return null;
  }
  const href =
    typeof p.href === "string" && p.href.trim().length > 0
      ? p.href.trim()
      : undefined;
  return { text, ...(href ? { href } : {}) };
}

export async function getHeroSectionBySlug(
  slug: string,
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<HeroSectionViewModel | null> {
  const map = providedMap ?? (await fetchPublicContentMap());
  const hasLayout = map.has("home-layout");
  const block = map.get(slug);

  if (!block) {
    if (slug === "home-hero" && !hasLayout) {
      return DEFAULT_HERO_DATA;
    }
    return null;
  }

  const p = block.payload ?? {};
  return {
    id: slug,
    heading: str(p.heading, block.title || DEFAULT_HERO_DATA.heading),
    subheading:
      typeof p.subheading === "string"
        ? p.subheading.trim() || undefined
        : undefined,
    ctaLabel:
      typeof p.ctaLabel === "string"
        ? p.ctaLabel.trim() || undefined
        : undefined,
    ctaHref:
      typeof p.ctaHref === "string"
        ? p.ctaHref.trim() || undefined
        : undefined,
    imageSrc: resolveMediaUrl(
      typeof p.imageSrc === "string" ? p.imageSrc : null,
      DEFAULT_HERO_DATA.imageSrc
    ),
    imageAlt: str(
      p.imageAlt,
      str(p.heading, block.title || DEFAULT_HERO_DATA.imageAlt)
    ),
  };
}

export async function getHomeHeroContent(
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<HeroSectionViewModel> {
  return (await getHeroSectionBySlug("home-hero", providedMap)) ?? DEFAULT_HERO_DATA;
}

export async function getEditorialSplitBySlug(
  slug: string,
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<EditorialSplitViewModel | null> {
  const map = providedMap ?? (await fetchPublicContentMap());
  const hasLayout = map.has("home-layout");
  const block = map.get(slug);

  if (!block) {
    if (slug === "home-editorial-split" && !hasLayout) {
      return { panels: DEFAULT_EDITORIAL_PANELS };
    }
    return null;
  }

  const rawPanels = block.payload?.panels;
  if (!Array.isArray(rawPanels)) {
    if (slug === "home-editorial-split" && !hasLayout) {
      return { panels: DEFAULT_EDITORIAL_PANELS };
    }
    return null;
  }

  const panels: EditorialSplitPanelViewModel[] = [];
  for (let idx = 0; idx < rawPanels.length; idx++) {
    const over = rawPanels[idx] as Record<string, unknown> | undefined;
    if (!over || typeof over !== "object") continue;
    const def = DEFAULT_EDITORIAL_PANELS[idx];
    const heading = str(over.heading, def?.heading ?? `Panel ${idx + 1}`);
    panels.push({
      id: str(over.id, def?.id ?? `${slug}-panel-${idx + 1}`),
      heading,
      ctaLabel: str(over.ctaLabel, def?.ctaLabel ?? "Shop"),
      ctaHref: str(over.ctaHref, def?.ctaHref ?? "/collections/all"),
      imageSrc: resolveMediaUrl(
        typeof over.imageSrc === "string" ? over.imageSrc : null,
        def?.imageSrc ?? "/images/hero-silver.jpg"
      ),
      imageAlt: str(over.imageAlt, heading),
    });
  }

  if (panels.length === 0) {
    return null;
  }
  return { panels };
}

export async function getEditorialSplitContent(
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<EditorialSplitViewModel> {
  return (
    (await getEditorialSplitBySlug("home-editorial-split", providedMap)) ?? {
      panels: DEFAULT_EDITORIAL_PANELS,
    }
  );
}

export async function getFeatureBannerBySlug(
  slug: string,
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<FeatureBannerViewModel | null> {
  const map = providedMap ?? (await fetchPublicContentMap());
  const block = map.get(slug);
  if (!block) {
    return null;
  }

  const p = block.payload ?? {};
  const heading = str(p.heading, block.title);
  if (!heading) {
    return null;
  }
  return {
    id: slug,
    heading,
    ctaLabel: str(p.ctaLabel, "Shop Now"),
    ctaAriaLabel:
      typeof p.ctaAriaLabel === "string" && p.ctaAriaLabel.trim().length > 0
        ? p.ctaAriaLabel.trim()
        : undefined,
    ctaHref: str(p.ctaHref, "/collections/all"),
    imageSrc: resolveMediaUrl(
      typeof p.imageSrc === "string" ? p.imageSrc : null,
      "/images/hero-silver.jpg"
    ),
    imageAlt: str(p.imageAlt, heading),
  };
}

export async function getAllProductsBannerContent(): Promise<FeatureBannerViewModel> {
  return {
    id: "all-products",
    heading: "All Products",
    ctaLabel: "Shop All",
    ctaAriaLabel: "Shop all products",
    ctaHref: "/collections/all",
    imageSrc: "/images/hero-silver.jpg",
    imageAlt: "925 sterling silver rings collection",
  };
}

const DEFAULT_HEADER_CONFIG: SiteHeaderConfig = {
  searchPlaceholder: "Search Products...",
  showSearch: true,
  showAccount: true,
  showWishlist: true,
  showCart: true,
};

const DEFAULT_FOOTER_COLUMNS: SiteFooterColumn[] = [
  {
    id: "col-shop",
    heading: "Shop",
    links: [
      { href: "/collections/all", label: "Collections" },
      { href: "/categories/all", label: "Categories" },
      { href: "/collections/best-sellers", label: "Best Sellers" },
      { href: "/collections/new-arrivals", label: "New Arrivals" },
    ],
  },
  {
    id: "col-guide",
    heading: "Guide",
    links: [
      { href: "/silver-guide", label: "Silver Guide" },
      { href: "/jewellery-care", label: "Jewellery Care" },
      { href: "/about", label: "About Us" },
      { href: "/contact", label: "Contact Us" },
    ],
  },
  {
    id: "col-policies",
    heading: "Policies",
    links: [
      { href: "/policies/shipping", label: "Shipping & Delivery" },
      { href: "/policies/returns", label: "Returns & Exchange" },
      { href: "/policies/privacy", label: "Privacy Policy" },
      { href: "/policies/terms", label: "Terms of Service" },
    ],
  },
];

const DEFAULT_FOOTER_CONFIG: SiteFooterConfig = {
  brandName: "SHRI GAAJANMAA SILVER",
  brandNote:
    "Exclusive Silver Showroom · # 10-168, Gopalapatnam, Visakhapatnam - 530027 · +91 93814 27180 · care@shrigaajanmaasilver.com",
  legalText: `© ${new Date().getFullYear()} Shri Gaajanmaa Silver. All rights reserved.`,
  purityText: "925 Sterling Silver · Hallmarked",
  columns: DEFAULT_FOOTER_COLUMNS,
};

export async function getSiteChromeContent(
  providedMap?: Map<string, CmsContentBlockDto>
): Promise<SiteChromeViewModel> {
  const map = providedMap ?? (await fetchPublicContentMap());

  const headerPayload = map.get("site-header")?.payload ?? {};
  const header: SiteHeaderConfig = {
    searchPlaceholder: str(
      headerPayload.searchPlaceholder,
      DEFAULT_HEADER_CONFIG.searchPlaceholder
    ),
    showSearch: headerPayload.showSearch !== false,
    showAccount: headerPayload.showAccount !== false,
    showWishlist: headerPayload.showWishlist !== false,
    showCart: headerPayload.showCart !== false,
  };

  const footerPayload = map.get("site-footer")?.payload ?? {};
  let columns = DEFAULT_FOOTER_COLUMNS;
  if (Array.isArray(footerPayload.columns)) {
    const parsedCols: SiteFooterColumn[] = [];
    for (let idx = 0; idx < footerPayload.columns.length; idx++) {
      const rawCol = footerPayload.columns[idx] as Record<string, unknown> | undefined;
      if (!rawCol || typeof rawCol !== "object") continue;
      const heading = typeof rawCol.heading === "string" ? rawCol.heading.trim() : "";
      if (!heading) continue;
      const rawLinks = Array.isArray(rawCol.links) ? rawCol.links : [];
      const links: SiteFooterLink[] = [];
      for (const rawLink of rawLinks) {
        if (!rawLink || typeof rawLink !== "object") continue;
        const lObj = rawLink as Record<string, unknown>;
        const label = typeof lObj.label === "string" ? lObj.label.trim() : "";
        const href = typeof lObj.href === "string" ? lObj.href.trim() : "";
        if (!label || !href) continue;
        links.push({ label, href });
      }
      parsedCols.push({
        id: str(rawCol.id, `col-${idx + 1}`),
        heading,
        links,
      });
    }
    columns = parsedCols;
  }

  const footer: SiteFooterConfig = {
    brandName: str(footerPayload.brandName, DEFAULT_FOOTER_CONFIG.brandName),
    brandNote: str(footerPayload.brandNote, DEFAULT_FOOTER_CONFIG.brandNote),
    legalText: str(footerPayload.legalText, DEFAULT_FOOTER_CONFIG.legalText),
    purityText: str(footerPayload.purityText, DEFAULT_FOOTER_CONFIG.purityText),
    columns,
  };

  return { header, footer };
}
