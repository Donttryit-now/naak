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

const allowSearchIndexing = process.env.ALLOW_SEARCH_INDEXING === "true";

export const metadata: Metadata = {
    title: "Shri Gaajanmaa Silver",
    description: "Fine 925 sterling silver jewellery storefront.",
    robots: allowSearchIndexing
      ? { index: true, follow: true }
      : { index: false, follow: false, nocache: true },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={manrope.variable}>
      <body>{children}</body>
    </html>
  );
}

