import type { CmsBlock, CmsSectionType } from "./types";

export type StaticPageGroup = "brand" | "policy" | "custom";

export interface StaticPageSubsectionDraft {
  heading: string;
  paragraphs: string[];
  bullets: string[];
  imageSrc: string;
  imageAlt: string;
}

export interface StaticPagePayloadDraft {
  eyebrow: string;
  subtitle: string;
  lastUpdated: string;
  heroImageSrc: string;
  heroImageAlt: string;
  body: string;
  showContactCard: boolean;
  sections: StaticPageSubsectionDraft[];
}

export interface StaticPageDefinition {
  slug: string;
  routePath: string;
  defaultTitle: string;
  defaultEyebrow: string;
  group: StaticPageGroup;
  sectionType: CmsSectionType;
  description: string;
  defaultPayload: StaticPagePayloadDraft;
}

export interface StaticPageEntry {
  slug: string;
  routePath: string;
  title: string;
  group: StaticPageGroup;
  sectionType: CmsSectionType;
  description: string;
  isBuiltIn: boolean;
  isSavedInDb: boolean;
  isPublished: boolean;
  block?: CmsBlock;
  definition?: StaticPageDefinition;
}

export const BUILT_IN_STATIC_PAGES: StaticPageDefinition[] = [
  {
    slug: "about",
    routePath: "/about",
    defaultTitle: "About Shri Gaajanmaa Silver",
    defaultEyebrow: "Shri Gaajanmaa Silver",
    group: "brand",
    sectionType: "POLICY_PAGE",
    description: "Brand story, showroom address, proprietor & contact details.",
    defaultPayload: {
      eyebrow: "Shri Gaajanmaa Silver",
      subtitle:
        "Exclusive Silver Showroom — Wholesale & Retail, Gopalapatnam, Visakhapatnam.",
      lastUpdated: "December 2026",
      heroImageSrc: "",
      heroImageAlt: "",
      body: "Shri Gaajanmaa Silver is an exclusive silver showroom based in Gopalapatnam, Visakhapatnam, Andhra Pradesh, serving wholesale and retail customers across India. Led by proprietor Manveer Singh Dewal, we specialise in hallmarked 925 sterling silver jewellery (HSN 7113), sacred pooja essentials, and heirloom dining tableware (HSN 7114) with transparent live-rate pricing and GST tax invoicing.",
      showContactCard: true,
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
          imageSrc: "",
          imageAlt: "",
        },
        {
          heading: "Online & In-Store Commitment",
          paragraphs: [
            "Every online order is packed under tamper-evident security seals with weight verification and dispatched via insured logistics. Customers are always welcome to inspect pieces in person at our Visakhapatnam showroom or reach our support team directly by phone or email.",
          ],
          bullets: [],
          imageSrc: "",
          imageAlt: "",
        },
      ],
    },
  },
  {
    slug: "silver-guide",
    routePath: "/silver-guide",
    defaultTitle: "Silver Purity & Hallmark Guide",
    defaultEyebrow: "Guide",
    group: "brand",
    sectionType: "PURITY_GUIDE",
    description: "Educational silver purity & BIS hallmark guide content.",
    defaultPayload: {
      eyebrow: "Guide",
      subtitle:
        "Understanding 925 sterling silver, 990 and 999 fine silver, BIS hallmarking, and transparent live-rate pricing.",
      lastUpdated: "December 2026",
      heroImageSrc: "",
      heroImageAlt: "",
      body: "All Shri Gaajanmaa Silver jewellery is crafted in hallmarked 925 sterling silver (HSN 7113), while sacred pooja articles and heirloom dining tableware are offered in 925, 990, and 999 silver (HSN 7114). Every piece above the statutory threshold carries a BIS HUID hallmark verification record.",
      showContactCard: true,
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
          imageSrc: "",
          imageAlt: "",
        },
        {
          heading: "Transparent Live-Rate Pricing",
          paragraphs: [
            "Every price displayed on shrigaajanmaasilver.com is calculated on our server using the current Indian landed silver benchmark multiplied by exact net silver weight, plus making charges, applicable stone charges, and 3% GST as specified on your tax invoice.",
          ],
          bullets: [],
          imageSrc: "",
          imageAlt: "",
        },
      ],
    },
  },
  {
    slug: "jewellery-care",
    routePath: "/jewellery-care",
    defaultTitle: "Silver Jewellery Care",
    defaultEyebrow: "Care Guide",
    group: "brand",
    sectionType: "PURITY_GUIDE",
    description: "Care instructions shown to customers.",
    defaultPayload: {
      eyebrow: "Care Guide",
      subtitle:
        "Simple steps to preserve the natural lustre and finish of your sterling silver jewellery and pooja silverware.",
      lastUpdated: "December 2026",
      heroImageSrc: "",
      heroImageAlt: "",
      body: "Store your silver jewellery and pooja articles in an airtight pouch or soft cloth box away from direct moisture, perfumes, soaps, and harsh household chemicals. Gently wipe with a soft microfibre cloth after wear to preserve its natural shine.",
      showContactCard: true,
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
          imageSrc: "",
          imageAlt: "",
        },
        {
          heading: "Cleaning & Showroom Polishing",
          paragraphs: [
            "Clean lightly tarnished pieces with lukewarm water, mild soap, and a soft microfibre cloth. Pat completely dry before storing. For oxidised or stone-studded jewellery, avoid abrasive dips and visit our Gopalapatnam showroom for professional cleaning.",
          ],
          bullets: [],
          imageSrc: "",
          imageAlt: "",
        },
      ],
    },
  },
  {
    slug: "policy-shipping",
    routePath: "/policies/shipping",
    defaultTitle: "Shipping & Delivery Policy",
    defaultEyebrow: "Policy",
    group: "policy",
    sectionType: "POLICY_PAGE",
    description: "Insured pan-India dispatch, packaging seal & OTP delivery policy.",
    defaultPayload: {
      eyebrow: "Policy",
      subtitle:
        "Insured pan-India dispatch with tamper-evident packaging and OTP-verified handover.",
      lastUpdated: "December 2026",
      heroImageSrc: "",
      heroImageAlt: "",
      body: "All online orders placed on shrigaajanmaasilver.com are dispatched from Shri Gaajanmaa Silver, # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh. Because silver is a precious metal, every parcel is fully insured in transit and packed with tamper-evident security seals.",
      showContactCard: true,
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
          imageSrc: "",
          imageAlt: "",
        },
        {
          heading: "Packaging, Tracking & Delivery Security",
          paragraphs: [
            "Every parcel uses discreet, unbranded outer packaging with a tamper-evident seal and recorded pre-dispatch weight proof. A tracking link is emailed to you upon dispatch. High-value deliveries require recipient OTP verification at handover — please inspect the outer seal before accepting delivery and do not accept a visibly tampered package.",
          ],
          bullets: [],
          imageSrc: "",
          imageAlt: "",
        },
      ],
    },
  },
  {
    slug: "policy-returns",
    routePath: "/policies/returns",
    defaultTitle: "Returns, Cancellation & Refund Policy",
    defaultEyebrow: "Policy",
    group: "policy",
    sectionType: "POLICY_PAGE",
    description: "Cancellation, 7-day return & Razorpay refund timeline policy.",
    defaultPayload: {
      eyebrow: "Policy",
      subtitle:
        "Transparent cancellation, 7-day return & exchange terms, and Razorpay refund timelines.",
      lastUpdated: "December 2026",
      heroImageSrc: "",
      heroImageAlt: "",
      body: "At Shri Gaajanmaa Silver, customer trust comes first. Because silver pricing fluctuates daily with bullion rates and jewellery requires hygiene and weight verification, all cancellations, returns, exchanges, and refunds follow the clear terms below.",
      showContactCard: true,
      sections: [
        {
          heading: "Order Cancellation",
          paragraphs: [
            "Orders may be cancelled before dispatch by emailing care@shrigaajanmaasilver.com or calling +91 93814 27180 / +91 76010 52297 with your order number. Once a parcel has been packed, sealed, and handed to the insured courier partner, it cannot be cancelled in transit and will follow the return policy upon delivery.",
          ],
          bullets: [],
          imageSrc: "",
          imageAlt: "",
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
          imageSrc: "",
          imageAlt: "",
        },
        {
          heading: "Refund Processing Timeline (Razorpay)",
          paragraphs: [
            "Once your returned parcel is received and passes weight, purity, and quality inspection (within 2 business days of receipt), approved refunds are initiated immediately to the original payment method via Razorpay. Funds typically reflect in your bank account, card statement, or UPI app within 5 to 7 business days depending on your bank.",
          ],
          bullets: [],
          imageSrc: "",
          imageAlt: "",
        },
      ],
    },
  },
  {
    slug: "policy-privacy",
    routePath: "/policies/privacy",
    defaultTitle: "Privacy Policy",
    defaultEyebrow: "Policy",
    group: "policy",
    sectionType: "POLICY_PAGE",
    description: "DPDP Act 2023 privacy policy & Grievance Officer details.",
    defaultPayload: {
      eyebrow: "Policy",
      subtitle:
        "How Shri Gaajanmaa Silver collects, encrypts, and protects your personal data under Indian law (DPDP Act 2023).",
      lastUpdated: "December 2026",
      heroImageSrc: "",
      heroImageAlt: "",
      body: "Shri Gaajanmaa Silver respects your privacy and complies with India's Information Technology Act, 2000 and Digital Personal Data Protection (DPDP) Act, 2023. This policy explains what information we collect when you browse shrigaajanmaasilver.com, place an order, or contact our Visakhapatnam showroom.",
      showContactCard: true,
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
          imageSrc: "",
          imageAlt: "",
        },
        {
          heading: "Payment Security & Data Protection",
          paragraphs: [
            "Online payments are processed securely by RBI-authorised payment aggregators (Razorpay). We never store your credit/debit card numbers, CVV, UPI PIN, or net-banking passwords on our servers. Sensitive personal data such as addresses and PAN references are encrypted at rest with strict access controls.",
          ],
          bullets: [],
          imageSrc: "",
          imageAlt: "",
        },
        {
          heading: "Grievance Officer & Data Requests",
          paragraphs: [
            "We do not sell or rent your personal data to third parties. Data is shared strictly with essential service partners (payment gateway, insured courier, email delivery, and statutory tax authorities). To request access, correction, or deletion of your personal data, contact our Grievance Officer: Manveer Singh Dewal at care@shrigaajanmaasilver.com or +91 93814 27180.",
          ],
          bullets: [],
          imageSrc: "",
          imageAlt: "",
        },
      ],
    },
  },
  {
    slug: "policy-terms",
    routePath: "/policies/terms",
    defaultTitle: "Terms of Service",
    defaultEyebrow: "Policy",
    group: "policy",
    sectionType: "POLICY_PAGE",
    description: "Terms of service, live silver rate billing & jurisdiction.",
    defaultPayload: {
      eyebrow: "Policy",
      subtitle:
        "Terms governing purchases, live-rate silver pricing, hallmarking, and jurisdiction for Shri Gaajanmaa Silver.",
      lastUpdated: "December 2026",
      heroImageSrc: "",
      heroImageAlt: "",
      body: "By accessing or placing an order on https://shrigaajanmaasilver.com, you agree to these Terms of Service with Shri Gaajanmaa Silver (# 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India).",
      showContactCard: true,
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
          imageSrc: "",
          imageAlt: "",
        },
        {
          heading: "Limitation of Liability & Intellectual Property",
          paragraphs: [
            "All photographs, descriptions, designs, and brand assets on shrigaajanmaasilver.com belong to Shri Gaajanmaa Silver and may not be reproduced without written consent. Our liability for any order is limited to the invoice value paid for that order.",
          ],
          bullets: [],
          imageSrc: "",
          imageAlt: "",
        },
        {
          heading: "Governing Law & Dispute Resolution",
          paragraphs: [
            "These terms are governed by the laws of India. Any dispute arising out of online orders or showroom purchases shall be subject to the exclusive jurisdiction of the competent courts in Visakhapatnam, Andhra Pradesh.",
          ],
          bullets: [],
          imageSrc: "",
          imageAlt: "",
        },
      ],
    },
  },
];

const BUILT_IN_BY_SLUG = new Map<string, StaticPageDefinition>(
  BUILT_IN_STATIC_PAGES.map((def) => [def.slug, def])
);

export const SITE_CONTACT_SLUG = "site-contact";

export const DEFAULT_SITE_CONTACT_PAYLOAD: Record<string, string> = {
  heading: "Shri Gaajanmaa Silver — Showroom & Grievance Contact",
  tradeName: "Shri Gaajanmaa Silver",
  tradeSubtitle: "Exclusive Silver Showroom (Wholesale & Retail)",
  proprietor: "Manveer Singh Dewal",
  address:
    "# 10-168, Beside Kumar Shirts, Main Road,\nGopalapatnam, Visakhapatnam - 530027,\nAndhra Pradesh, India",
  cellPhone: "+91 93814 27180",
  altPhone: "+91 91826 31432",
  shopPhone: "+91 76010 52297",
  email: "care@shrigaajanmaasilver.com",
  social: "Instagram: @shreegajanmasilverpalace054",
};

export function normalizeSiteContactPayload(
  rawPayload: Record<string, unknown> | undefined
): Record<string, string> {
  const p = rawPayload ?? {};
  const read = (key: string) =>
    typeof p[key] === "string" ? (p[key] as string) : (DEFAULT_SITE_CONTACT_PAYLOAD[key] ?? "");
  return {
    heading: read("heading"),
    tradeName: read("tradeName"),
    tradeSubtitle: read("tradeSubtitle"),
    proprietor: read("proprietor"),
    address: read("address"),
    cellPhone: read("cellPhone"),
    altPhone: read("altPhone"),
    shopPhone: read("shopPhone"),
    email: read("email"),
    social: read("social"),
  };
}

export function isHomepageOrChromeSlug(slug: string): boolean {
  return (
    slug.startsWith("home-") ||
    slug === "site-header" ||
    slug === "site-footer" ||
    slug === SITE_CONTACT_SLUG
  );
}

export function getStaticPageRoutePath(slug: string): string {
  const def = BUILT_IN_BY_SLUG.get(slug);
  if (def) return def.routePath;
  if (slug.startsWith("policy-")) {
    return `/policies/${slug.slice("policy-".length)}`;
  }
  return `/policies/${slug}`;
}

export function getBuiltInStaticPage(slug: string): StaticPageDefinition | undefined {
  return BUILT_IN_BY_SLUG.get(slug);
}

function readStr(val: unknown, fallback = ""): string {
  return typeof val === "string" ? val : fallback;
}

function readStrList(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((x): x is string => typeof x === "string");
}

export function normalizeStaticPagePayload(
  rawPayload: Record<string, unknown> | undefined,
  def?: StaticPageDefinition,
  sectionType?: CmsSectionType
): StaticPagePayloadDraft {
  const p = rawPayload ?? {};
  const fallbackEyebrow =
    def?.defaultEyebrow ??
    (sectionType === "POLICY_PAGE"
      ? "Policy"
      : sectionType === "PURITY_GUIDE"
        ? "Guide"
        : "Information");

  const defaultPayload = def?.defaultPayload;

  const rawSections = Array.isArray(p.sections) ? p.sections : undefined;
  const sections: StaticPageSubsectionDraft[] =
    rawSections !== undefined
      ? rawSections
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
          .map((obj) => ({
            heading: readStr(obj.heading),
            paragraphs: readStrList(obj.paragraphs),
            bullets: readStrList(obj.bullets),
            imageSrc: readStr(obj.imageSrc),
            imageAlt: readStr(obj.imageAlt),
          }))
      : defaultPayload
        ? structuredClone(defaultPayload.sections)
        : [];

  return {
    eyebrow: readStr(p.eyebrow, defaultPayload?.eyebrow ?? fallbackEyebrow),
    subtitle: readStr(p.subtitle, defaultPayload?.subtitle ?? ""),
    lastUpdated: readStr(p.lastUpdated, defaultPayload?.lastUpdated ?? "December 2026"),
    heroImageSrc: readStr(p.heroImageSrc, defaultPayload?.heroImageSrc ?? ""),
    heroImageAlt: readStr(p.heroImageAlt, defaultPayload?.heroImageAlt ?? ""),
    body: readStr(p.body, defaultPayload?.body ?? ""),
    showContactCard:
      typeof p.showContactCard === "boolean"
        ? p.showContactCard
        : defaultPayload?.showContactCard ?? true,
    sections,
  };
}

export function buildStaticPageList(blocks: CmsBlock[]): StaticPageEntry[] {
  const bySlug = new Map<string, CmsBlock>();
  for (const b of blocks) {
    bySlug.set(b.slug, b);
  }

  const entries: StaticPageEntry[] = BUILT_IN_STATIC_PAGES.map((def) => {
    const block = bySlug.get(def.slug);
    return {
      slug: def.slug,
      routePath: def.routePath,
      title: block?.title ?? def.defaultTitle,
      group: def.group,
      sectionType: block?.sectionType ?? def.sectionType,
      description: def.description,
      isBuiltIn: true,
      isSavedInDb: Boolean(block),
      isPublished: block ? block.isPublished : true,
      block,
      definition: def,
    };
  });

  for (const b of blocks) {
    if (isHomepageOrChromeSlug(b.slug) || BUILT_IN_BY_SLUG.has(b.slug)) {
      continue;
    }
    entries.push({
      slug: b.slug,
      routePath: getStaticPageRoutePath(b.slug),
      title: b.title,
      group: "custom",
      sectionType: b.sectionType,
      description: `Custom static page (${getStaticPageRoutePath(b.slug)})`,
      isBuiltIn: false,
      isSavedInDb: true,
      isPublished: b.isPublished,
      block: b,
    });
  }

  return entries;
}
