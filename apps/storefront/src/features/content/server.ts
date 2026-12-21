import { resolveMediaUrl } from "../../lib/config/api";
import { fetchPublicContentMap } from "../../lib/server/dal/public/content";
import type {
  ContentArticleSectionViewModel,
  ContentArticleSubsectionViewModel,
  EditorialSplitViewModel,
  FeatureBannerViewModel,
  HeroSectionViewModel,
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

export async function getContentArticleBySlug(
  slug: string
): Promise<ContentArticleSectionViewModel | null> {
  const def = ARTICLE_DEFAULTS[slug];
  if (!def) {
    return null;
  }

  const map = await fetchPublicContentMap();
  const block = map.get(slug);
  if (!block) {
    return def;
  }

  const p = block.payload ?? {};
  const body = typeof p.body === "string" && p.body.trim().length > 0 ? p.body.trim() : null;
  const rawSections = Array.isArray(p.sections) ? p.sections : null;

  let sections: ContentArticleSubsectionViewModel[] = def.sections;
  if (rawSections && rawSections.length > 0) {
    const parsed: ContentArticleSubsectionViewModel[] = [];
    for (const item of rawSections) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const heading = typeof obj.heading === "string" ? obj.heading.trim() : "";
      if (!heading) continue;
      const paragraphs = Array.isArray(obj.paragraphs)
        ? obj.paragraphs.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        : [];
      const bullets = Array.isArray(obj.bullets)
        ? obj.bullets.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        : undefined;
      parsed.push({
        heading,
        paragraphs,
        ...(bullets && bullets.length > 0 ? { bullets } : {}),
      });
    }
    if (parsed.length > 0) {
      sections = parsed;
    }
  }

  return {
    ...def,
    title: str(block.title, def.title),
    subtitle: str(p.subtitle, def.subtitle),
    lastUpdated: str(p.lastUpdated, def.lastUpdated),
    paragraphs: body ? [body] : def.paragraphs,
    sections,
  };
}

export async function getHomeHeroContent(): Promise<HeroSectionViewModel> {
  const map = await fetchPublicContentMap();
  const p = map.get("home-hero")?.payload ?? {};
  return {
    id: "home-primary",
    heading: str(p.heading, "925 Sterling Silver Collection"),
    subheading: str(
      p.subheading,
      "Handcrafted silver jewellery for everyday elegance"
    ),
    ctaLabel: str(p.ctaLabel, "Shop Now"),
    ctaHref: str(p.ctaHref, "/collections/all"),
    imageSrc: resolveMediaUrl(
      typeof p.imageSrc === "string" ? p.imageSrc : null,
      "/images/hero-banner.jpg"
    ),
    imageAlt: str(
      p.imageAlt,
      "Handcrafted 925 sterling silver jewellery showcase"
    ),
  };
}

export async function getEditorialSplitContent(): Promise<EditorialSplitViewModel> {
  const defaults: EditorialSplitViewModel = {
    panels: [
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
    ],
  };

  const map = await fetchPublicContentMap();
  const rawPanels = map.get("home-editorial-split")?.payload?.panels;
  if (!Array.isArray(rawPanels) || rawPanels.length === 0) {
    return defaults;
  }

  return {
    panels: defaults.panels.map((def, idx) => {
      const over = rawPanels[idx] as Record<string, unknown> | undefined;
      if (!over || typeof over !== "object") return def;
      return {
        id: str(over.id, def.id),
        heading: str(over.heading, def.heading),
        ctaLabel: str(over.ctaLabel, def.ctaLabel),
        ctaHref: str(over.ctaHref, def.ctaHref),
        imageSrc: resolveMediaUrl(
          typeof over.imageSrc === "string" ? over.imageSrc : null,
          def.imageSrc
        ),
        imageAlt: str(over.imageAlt, def.imageAlt),
      };
    }),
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
