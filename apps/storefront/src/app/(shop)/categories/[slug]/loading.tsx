import gridStyles from "../../../../features/catalogue/components/best-sellers-section.module.css";
import sectionStyles from "../../../../features/catalogue/components/category-listing-section.module.css";

export default function CategoryLoading() {
  return (
    <section
      className={sectionStyles.section}
      aria-busy="true"
      aria-label="Loading category products"
    >
      <div className={gridStyles.grid}>
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className={gridStyles.card}>
            <div className={gridStyles.imageWrapper} />
          </div>
        ))}
      </div>
    </section>
  );
}
