"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { BestSellerProductViewModel } from "../types";
import { ProductCardGrid } from "./product-card-grid";
import styles from "./best-sellers-section.module.css";

const RECENTLY_VIEWED_STORAGE_KEY = "sj:recently-viewed";
const MAX_STORED_ITEMS = 8;
const MAX_VISIBLE_ITEMS = 4;

interface RecentlyViewedSectionProps {
  currentProduct: BestSellerProductViewModel;
}

export function RecentlyViewedSection({
  currentProduct,
}: RecentlyViewedSectionProps) {
  const [recentProducts, setRecentProducts] = useState<
    BestSellerProductViewModel[]
  >([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      const stored = Array.isArray(parsed)
        ? parsed.filter(
            (item): item is BestSellerProductViewModel =>
              typeof item === "object" &&
              item !== null &&
              typeof (item as BestSellerProductViewModel).slug === "string" &&
              typeof (item as BestSellerProductViewModel).name === "string" &&
              typeof (item as BestSellerProductViewModel).href === "string"
          )
        : [];

      const others = stored.filter(
        (item) => item.slug !== currentProduct.slug
      );
      setRecentProducts(others.slice(0, MAX_VISIBLE_ITEMS));

      const updated = [currentProduct, ...others].slice(0, MAX_STORED_ITEMS);
      window.localStorage.setItem(
        RECENTLY_VIEWED_STORAGE_KEY,
        JSON.stringify(updated)
      );
    } catch {
      // Ignore storage failures in restricted browsing contexts
    }
  }, [currentProduct]);

  if (recentProducts.length === 0) {
    return null;
  }

  const headingId = "recently-viewed-heading";

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <div className={styles.headerRow}>
        <h2 id={headingId} className={styles.heading}>
          Recently Viewed
        </h2>
        <Link href="/collections/all" className={styles.ctaButton}>
          <span className={styles.ctaLabel}>Shop All</span>
        </Link>
      </div>

      <ProductCardGrid products={recentProducts} />
    </section>
  );
}
