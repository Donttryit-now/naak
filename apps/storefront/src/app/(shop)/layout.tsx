import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "../../components/layout";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="main-content">{children}</main>
      <SiteFooter />
    </>
  );
}
