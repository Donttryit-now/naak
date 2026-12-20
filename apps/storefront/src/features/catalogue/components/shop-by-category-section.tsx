import type { ShopByCategoryViewModel } from "../types";
import { CategoryShowcase } from "./category-showcase";
import styles from "./shop-by-category-section.module.css";

interface ShopByCategorySectionProps {
  data: ShopByCategoryViewModel | null;
}

export function ShopByCategorySection({ data }: ShopByCategorySectionProps) {
  if (!data || data.categories.length === 0) {
    return null;
  }

  const headingId = "shop-by-category-heading";

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <div className={styles.headerRow}>
        <h2 id={headingId} className={styles.heading}>
          {data.heading}
        </h2>
      </div>

      <CategoryShowcase categories={data.categories.slice(0, 3)} />
    </section>
  );
}
