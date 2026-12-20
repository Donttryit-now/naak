import { getProductPriceAndAvailability } from "../queries/price-and-availability";
import styles from "./product-detail-section.module.css";

interface ProductPricePanelProps {
  slug: string;
}

export async function ProductPricePanel({ slug }: ProductPricePanelProps) {
  const pricing = await getProductPriceAndAvailability(slug);

  if (!pricing) {
    return null;
  }

  return (
    <div className={styles.pricePanel}>
      <div className={styles.priceRow}>
        <span className={styles.price}>{pricing.formattedPrice}</span>
        <span
          className={`${styles.stockStatus} ${
            pricing.inStock ? styles.stockIn : styles.stockOut
          }`}
        >
          {pricing.availabilityLabel}
        </span>
      </div>
    </div>
  );
}
