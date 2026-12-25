import type { ReactNode } from "react";
import { ScrollToTop, SiteFooter, SiteHeader } from "../../components/layout";
import { getSiteChromeContent } from "../../features/content/server";

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const chrome = await getSiteChromeContent();
  return (
    <>
      <ScrollToTop />
      <SiteHeader config={chrome.header} />
      <main id="main-content">{children}</main>
      <SiteFooter config={chrome.footer} />
    </>
  );
}
