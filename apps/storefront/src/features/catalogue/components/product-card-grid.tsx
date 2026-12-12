"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { BestSellerProductViewModel } from "../types";
import { QuickViewModal } from "./quick-view-modal";
import styles from "./best-sellers-section.module.css";

interface ProductCardGridProps {
  products: BestSellerProductViewModel[];
}

export function ProductCardGrid({ products }: ProductCardGridProps) {
  const [quickViewProduct, setQuickViewProduct] =
    useState<BestSellerProductViewModel | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  function handleAddToCart(productId: string) {
    setAddedId(productId);
    window.setTimeout(() => {
      setAddedId((current) => (current === productId ? null : current));
    }, 1500);
  }

  return (
    <>
      <div className={styles.grid}>
        {products.map((product) => {
          const isAdded = addedId === product.id;

          return (
            <article key={product.id} className={styles.card}>
              <div className={styles.imageWrapper}>
                <Link
                  href={product.href}
                  className={styles.imageLink}
                  aria-label={product.name}
                >
                  <Image
                    src={product.imageSrc}
                    alt={product.imageAlt}
                    fill
                    loading="lazy"
                    sizes="(max-width: 768px) 50vw, (max-width: 1024px) 50vw, 340px"
                    className={styles.image}
                  />
                </Link>

                <button
                  type="button"
                  className={styles.quickViewButton}
                  onClick={() => setQuickViewProduct(product)}
                >
                  Quick View
                </button>
              </div>

              <div className={styles.cardInfo}>
                <Link href={product.href} className={styles.infoLink}>
                  <h3 className={styles.productName}>{product.name}</h3>
                  <p className={styles.productPrice}>
                    {product.formattedPrice}
                  </p>
                </Link>

                <button
                  type="button"
                  className={styles.addToCartButton}
                  onClick={() => handleAddToCart(product.id)}
                >
                  <span className={styles.addToCartLabel}>
                    {isAdded ? "Added to Cart" : "Add to Cart"}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </>
  );
}
