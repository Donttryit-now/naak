import Image from "next/image";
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
  const isCollection = data.kind === "collection";
  const parentHref = isCollection ? "/collections/all" : "/categories/all";
  const parentLabel = isCollection ? "Collections" : "Categories";

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/" className={styles.breadcrumbLink}>
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={parentHref} className={styles.breadcrumbLink}>
          {parentLabel}
        </Link>
        <span aria-hidden="true">/</span>
        <span className={styles.breadcrumbCurrent}>{data.title}</span>
      </nav>

      {data.heroImageSrc ? (
        <div className={styles.heroBanner}>
          <Image
            src={data.heroImageSrc}
            alt={data.title}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 1424px"
            className={styles.heroImage}
          />
        </div>
      ) : null}

      <div className={styles.headerRow}>
        <div className={styles.titleBlock}>
          {data.audienceLabel ? (
            <p className={styles.audienceLabel}>{data.audienceLabel}</p>
          ) : null}
          <h1 id={headingId} className={styles.heading}>
            {data.title}
          </h1>
          {data.description ? (
            <p className={styles.description}>{data.description}</p>
          ) : null}
          {data.returnPolicyNote ? (
            <p className={styles.policyNote}>{data.returnPolicyNote}</p>
          ) : null}
        </div>
        <p className={styles.countText}>
          {data.productCount} {data.productCount === 1 ? "piece" : "pieces"}
        </p>
      </div>

      {data.siblingCategories.length > 0 ? (
        <nav
          className={styles.siblingNav}
          aria-label={isCollection ? "Related collections" : "Related categories"}
        >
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

      {data.products.length > 0 ? (
        <ProductCardGrid products={data.products} />
      ) : (
        <div className={styles.emptyState}>
          <p className={styles.emptyText}>
            No pieces are currently listed here yet.
          </p>
          <Link href="/collections/all" className={styles.emptyLink}>
            Explore All Jewellery
          </Link>
        </div>
      )}
    </section>
  );
}
