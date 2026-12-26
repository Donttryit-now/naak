import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Manrope } from "next/font/google";
import "../styles/globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const SITE_ORIGIN = "https://shrigaajanmaasilver.com";
const disallowSearchIndexing = process.env.ALLOW_SEARCH_INDEXING === "false";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: {
    default:
      "Shri Gaajanmaa Silver — Wholesale & Retail BIS Hallmarked 925 Silver Jewellery & Pure Silverware",
    template: "%s | Shri Gaajanmaa Silver",
  },
  description:
    "Exclusive wholesale & retail silver showroom in Gopalapatnam, Visakhapatnam. Shop BIS-hallmarked 925 sterling silver jewellery (HSN 7113) and 925, 990 & 999 pure silver pooja & dining tableware (HSN 7114) with transparent live-rate INR pricing and insured pan-India delivery.",
  keywords: [
    "Shri Gaajanmaa Silver",
    "retail and wholesale silver India",
    "wholesale silver showroom Visakhapatnam",
    "925 sterling silver jewellery India",
    "BIS hallmarked silver Visakhapatnam",
    "silver showroom Gopalapatnam",
    "990 pure silver pooja items",
    "999 fine silver idols",
    "silver dining tableware India",
    "wholesale silver jewellery Visakhapatnam",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_ORIGIN,
    siteName: "Shri Gaajanmaa Silver",
    title:
      "Shri Gaajanmaa Silver — BIS Hallmarked 925 Silver Jewellery & Pure Silverware",
    description:
      "Exclusive wholesale & retail silver showroom in Gopalapatnam, Visakhapatnam. Live-rate transparent INR pricing, GST tax invoices, insured pan-India delivery, and 7-day returns.",
  },
  twitter: {
    card: "summary_large_image",
    title:
      "Shri Gaajanmaa Silver — BIS Hallmarked 925 Silver Jewellery & Pure Silverware",
    description:
      "Hallmarked 925 sterling silver jewellery and 925/990/999 pure silver pooja & dining tableware from Visakhapatnam with insured pan-India delivery.",
  },
  robots: disallowSearchIndexing
    ? { index: false, follow: false, nocache: true }
    : { index: true, follow: true },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "JewelryStore",
      "@id": `${SITE_ORIGIN}/#store`,
      name: "Shri Gaajanmaa Silver",
      alternateName:
        "Shri Gaajanmaa Silver — Exclusive Wholesale & Retail Silver Showroom",
      description:
        "Exclusive Silver Showroom — Wholesale & Retail in Gopalapatnam, Visakhapatnam offering BIS-hallmarked 925 sterling silver jewellery (HSN 7113) and 925, 990, and 999 pure silver pooja essentials and dining tableware (HSN 7114) with transparent live-rate INR pricing and insured pan-India delivery.",
      url: SITE_ORIGIN,
      email: "care@shrigaajanmaasilver.com",
      telephone: "+91-93814-27180",
      contactPoint: [
        {
          "@type": "ContactPoint",
          telephone: "+91-93814-27180",
          contactType: "customer service",
          areaServed: "IN",
          availableLanguage: ["en", "te", "hi"],
        },
        {
          "@type": "ContactPoint",
          telephone: "+91-91826-31432",
          contactType: "sales",
          areaServed: "IN",
        },
        {
          "@type": "ContactPoint",
          telephone: "+91-76010-52297",
          contactType: "customer service",
          areaServed: "IN",
        },
      ],
      address: {
        "@type": "PostalAddress",
        streetAddress: "# 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam",
        addressLocality: "Visakhapatnam",
        addressRegion: "Andhra Pradesh",
        postalCode: "530027",
        addressCountry: "IN",
      },
      founder: {
        "@type": "Person",
        name: "Manveer Singh Dewal",
      },
      areaServed: {
        "@type": "Country",
        name: "India",
      },
      currenciesAccepted: "INR",
      paymentAccepted: "Razorpay, UPI, Credit Card, Debit Card, Net Banking",
      sameAs: ["https://www.instagram.com/shreegajanmasilverpalace054/"],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_ORIGIN}/#website`,
      url: SITE_ORIGIN,
      name: "Shri Gaajanmaa Silver",
      publisher: { "@id": `${SITE_ORIGIN}/#store` },
      inLanguage: "en-IN",
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_ORIGIN}/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={manrope.variable}>
      <head>
        <link
          rel="alternate"
          type="text/markdown"
          href="/llms.txt"
          title="LLMs.txt — Shri Gaajanmaa Silver"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

