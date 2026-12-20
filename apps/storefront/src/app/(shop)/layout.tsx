import type { ReactNode } from "react";
import { ScrollToTop, SiteFooter, SiteHeader } from "../../components/layout";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ScrollToTop />
      <SiteHeader />
      <main id="main-content">{children}</main>
      <SiteFooter />
    </>
  );
}
