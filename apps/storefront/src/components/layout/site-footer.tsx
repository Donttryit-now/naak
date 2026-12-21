import Link from "next/link";
import styles from "./site-footer.module.css";

const SHOP_LINKS = [
  { href: "/collections/all", label: "Collections" },
  { href: "/categories/all", label: "Categories" },
  { href: "/collections/best-sellers", label: "Best Sellers" },
  { href: "/collections/new-arrivals", label: "New Arrivals" },
] as const;

const GUIDE_LINKS = [
  { href: "/silver-guide", label: "Silver Guide" },
  { href: "/jewellery-care", label: "Jewellery Care" },
  { href: "/about", label: "About Us" },
] as const;

const POLICY_LINKS = [
  { href: "/policies/shipping", label: "Shipping & Delivery" },
  { href: "/policies/returns", label: "Returns & Exchange" },
  { href: "/policies/privacy", label: "Privacy Policy" },
  { href: "/policies/terms", label: "Terms of Service" },
] as const;

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.topGrid}>
          <div className={styles.brandCol}>
            <p className={styles.brandName}>SHRI GAAJANMAA SILVER</p>
            <p className={styles.brandNote}>
              Exclusive Silver Showroom · # 10-168, Gopalapatnam, Visakhapatnam
              - 530027 · +91 93814 27180 · care@shrigaajanmaasilver.com
            </p>
          </div>

          <nav className={styles.navCol} aria-label="Footer shop">
            <h2 className={styles.navHeading}>Shop</h2>
            <ul className={styles.navList}>
              {SHOP_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={styles.navLink}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className={styles.navCol} aria-label="Footer guide">
            <h2 className={styles.navHeading}>Guide</h2>
            <ul className={styles.navList}>
              {GUIDE_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={styles.navLink}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className={styles.navCol} aria-label="Footer policies">
            <h2 className={styles.navHeading}>Policies</h2>
            <ul className={styles.navList}>
              {POLICY_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={styles.navLink}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className={styles.bottomBar}>
          <p className={styles.legalText}>
            © {new Date().getFullYear()} Shri Gaajanmaa Silver. All rights
            reserved.
          </p>
          <p className={styles.purityText}>925 Sterling Silver · Hallmarked</p>
        </div>
      </div>
    </footer>
  );
}
