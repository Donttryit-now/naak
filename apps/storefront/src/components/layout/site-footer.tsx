import Link from "next/link";
import type { SiteFooterColumn, SiteFooterConfig } from "../../features/content";
import styles from "./site-footer.module.css";

const DEFAULT_COLUMNS: SiteFooterColumn[] = [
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

interface SiteFooterProps {
  config?: SiteFooterConfig;
}

export function SiteFooter({ config }: SiteFooterProps) {
  const brandName = config?.brandName || "SHRI GAAJANMAA SILVER";
  const brandNote =
    config?.brandNote ||
    "Exclusive Silver Showroom · # 10-168, Gopalapatnam, Visakhapatnam - 530027 · +91 93814 27180 · care@shrigaajanmaasilver.com";
  const legalText =
    config?.legalText ||
    `© ${new Date().getFullYear()} Shri Gaajanmaa Silver. All rights reserved.`;
  const purityText = config?.purityText || "925 Sterling Silver · Hallmarked";
  const columns = config?.columns ?? DEFAULT_COLUMNS;

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.topGrid}>
          <div className={styles.brandCol}>
            <p className={styles.brandName}>{brandName}</p>
            <p className={styles.brandNote}>{brandNote}</p>
          </div>

          {columns.map((col) => (
            <nav key={col.id} className={styles.navCol} aria-label={`Footer ${col.heading}`}>
              <h2 className={styles.navHeading}>{col.heading}</h2>
              <ul className={styles.navList}>
                {col.links.map((item, idx) => (
                  <li key={`${item.href}-${idx}`}>
                    <Link href={item.href} className={styles.navLink}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className={styles.bottomBar}>
          <p className={styles.legalText}>{legalText}</p>
          <p className={styles.purityText}>{purityText}</p>
        </div>
      </div>
    </footer>
  );
}
