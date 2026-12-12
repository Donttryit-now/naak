import Link from "next/link";
import type { BestSellersViewModel } from "../types";
import { ProductCardGrid } from "./product-card-grid";
import styles from "./best-sellers-section.module.css";

interface BestSellersSectionProps {
  data: BestSellersViewModel | null;
}

export function BestSellersSection({ data }: BestSellersSectionProps) {
  if (!data || data.products.length === 0) {
    return null;
  }

  const headingId = `${data.id}-heading`;

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <div className={styles.headerRow}>
        <h2 id={headingId} className={styles.heading}>
          {data.heading}
        </h2>
        <Link href={data.ctaHref} className={styles.ctaButton}>
          <span className={styles.ctaLabel}>{data.ctaLabel}</span>
        </Link>
      </div>

      <ProductCardGrid products={data.products} />
    </section>
  );
}
