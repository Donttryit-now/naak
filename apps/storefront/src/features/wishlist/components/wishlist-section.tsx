"use client";

import Link from "next/link";
import { ProductCardGrid } from "../../catalogue";
import { useWishlist } from "../hooks/use-wishlist";
import type { WishlistItemViewModel } from "../types";
import styles from "./wishlist-section.module.css";

interface WishlistSectionProps {
  initialItems: WishlistItemViewModel[];
}

export function WishlistSection({ initialItems }: WishlistSectionProps) {
  const { items, clearWishlist } = useWishlist(initialItems);
  const headingId = "wishlist-heading";

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/" className={styles.breadcrumbLink}>
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <span className={styles.breadcrumbCurrent}>Wishlist</span>
      </nav>

      <div className={styles.headerRow}>
        <div className={styles.titleBlock}>
          <h1 id={headingId} className={styles.heading}>
            Wishlist
          </h1>
          <p className={styles.countText}>
            {items.length} {items.length === 1 ? "piece" : "pieces"}
          </p>
        </div>

        {items.length > 0 ? (
          <button
            type="button"
            className={styles.clearButton}
            onClick={clearWishlist}
          >
            Clear All
          </button>
        ) : null}
      </div>

      {items.length > 0 ? (
        <ProductCardGrid products={items} />
      ) : (
        <div className={styles.emptyState}>
          <p className={styles.emptyTitle}>Your wishlist is empty</p>
          <Link href="/collections/all" className={styles.exploreButton}>
            Explore Collection
          </Link>
        </div>
      )}
    </section>
  );
}
