import Image from "next/image";
import Link from "next/link";
import type { ShopByOccasionViewModel } from "../types";
import styles from "./editorial-showcase-section.module.css";

interface ShopByOccasionSectionProps {
  data: ShopByOccasionViewModel | null;
}

export function ShopByOccasionSection({ data }: ShopByOccasionSectionProps) {
  if (!data || data.items.length === 0) {
    return null;
  }

  return (
    <section
      id="shop-by-occasion"
      className={styles.section}
      aria-labelledby="shop-by-occasion-heading"
    >
      <div className={styles.header}>
        <h2 id="shop-by-occasion-heading" className={styles.heading}>
          {data.heading}
        </h2>
        <p className={styles.description}>{data.description}</p>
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
