import Image from "next/image";
import Link from "next/link";
import type { ShopByOccasionViewModel } from "../types";
import styles from "./editorial-showcase-section.module.css";

interface ShopByOccasionSectionProps {
  data: ShopByOccasionViewModel | null;
  sectionId?: string;
}

export function ShopByOccasionSection({
  data,
  sectionId = "shop-by-occasion",
}: ShopByOccasionSectionProps) {
  if (!data || data.items.length === 0) {
    return null;
  }

  const headingId = `${sectionId}-heading`;

  return (
    <section
      id={sectionId}
      className={styles.section}
      aria-labelledby={headingId}
    >
      <div className={styles.header}>
        <h2 id={headingId} className={styles.heading}>
          {data.heading}
        </h2>
        {data.description ? (
          <p className={styles.description}>{data.description}</p>
        ) : null}
      </div>

      <div className={styles.grid}>
        {data.items.map((item) => (
          <Link key={item.id} href={item.href} className={styles.card}>
            <Image
              src={item.imageSrc}
              alt={item.imageAlt}
              fill
              sizes="(max-width: 768px) 74vw, 33vw"
              className={styles.image}
            />
            <span className={styles.overlay}>
              <span className={styles.cardTitle}>{item.label}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
