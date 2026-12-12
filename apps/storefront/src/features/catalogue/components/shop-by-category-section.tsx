import type { ShopByCategoryViewModel } from "../types";
import { CategoryShowcase } from "./category-showcase";
import styles from "./shop-by-category-section.module.css";

interface ShopByCategorySectionProps {
  data: ShopByCategoryViewModel | null;
}

export function ShopByCategorySection({ data }: ShopByCategorySectionProps) {
  if (!data) {
    return null;
  }

  const hasItems =
    data.categoriesByAudience.women.length > 0 ||
    data.categoriesByAudience.men.length > 0;

  if (!hasItems) {
    return null;
  }

  const headingId = "shop-by-category-heading";

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <CategoryShowcase
        headingId={headingId}
        heading={data.heading}
        defaultAudience={data.defaultAudience}
        categoriesByAudience={data.categoriesByAudience}
      />
    </section>
  );
}
