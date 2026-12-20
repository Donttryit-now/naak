import Link from "next/link";
import type { CategoryPageViewModel } from "../types";
import { ProductCardGrid } from "./product-card-grid";
import styles from "./category-listing-section.module.css";

interface CategoryListingSectionProps {
  data: CategoryPageViewModel | null;
}

export function CategoryListingSection({ data }: CategoryListingSectionProps) {
  if (!data) {
    return null;
  }

  const headingId = "category-listing-heading";

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/" className={styles.breadcrumbLink}>
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/categories/all" className={styles.breadcrumbLink}>
          Categories
        </Link>
        <span aria-hidden="true">/</span>
        <span className={styles.breadcrumbCurrent}>{data.title}</span>
      </nav>

      <div className={styles.headerRow}>
        <div className={styles.titleBlock}>
          {data.audienceLabel ? (
            <p className={styles.audienceLabel}>{data.audienceLabel}</p>
          ) : null}
          <h1 id={headingId} className={styles.heading}>
            {data.title}
          </h1>
        </div>
        <p className={styles.countText}>
          {data.productCount} {data.productCount === 1 ? "piece" : "pieces"}
        </p>
      </div>

      {data.siblingCategories.length > 0 ? (
        <nav className={styles.siblingNav} aria-label="Related categories">
          <ul className={styles.siblingList}>
            {data.siblingCategories.map((item) => {
              const isActive = item.slug === data.slug;
              return (
                <li key={item.slug}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`${styles.siblingLink} ${
                      isActive ? styles.siblingLinkActive : ""
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}

      <ProductCardGrid products={data.products} />
    </section>
  );
}
