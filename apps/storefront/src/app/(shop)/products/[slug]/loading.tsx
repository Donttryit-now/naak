import styles from "../../../../features/product-detail/components/product-detail-section.module.css";

export default function ProductLoading() {
  return (
    <section className={styles.section} aria-busy="true" aria-label="Loading product details">
      <div className={styles.layout}>
        <div className={styles.galleryColumn}>
          <div className={styles.galleryGrid}>
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className={styles.galleryCell}>
                <div className={styles.galleryImageBox} />
              </div>
            ))}
          </div>
        </div>

        <div className={styles.detailsColumn}>
          <div className={styles.skeletonBarSm} />
          <div style={{ height: 14 }} />
          <div className={styles.skeletonBarLg} />
          <div style={{ height: 18 }} />
          <div className={styles.skeletonBarLg} />
        </div>
      </div>
    </section>
  );
}
