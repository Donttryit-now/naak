"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { BestSellerProductViewModel } from "../types";
import { QuickViewModal } from "./quick-view-modal";
import styles from "./best-sellers-section.module.css";

const WISHLIST_STORAGE_KEY = "sj:wishlist";
const WISHLIST_EVENT = "sj:wishlist-updated";

interface StoredWishlistEntry {
  id: string;
  productId?: string;
  slug: string;
  name: string;
  formattedPrice: string;
  imageSrc: string;
  imageAlt: string;
  href: string;
}

function readStoredWishlist(): StoredWishlistEntry[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (entry): entry is StoredWishlistEntry =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as StoredWishlistEntry).slug === "string"
    );
  } catch {
    return [];
  }
}

interface ProductCardGridProps {
  products: BestSellerProductViewModel[];
}

export function ProductCardGrid({ products }: ProductCardGridProps) {
  const [quickViewProduct, setQuickViewProduct] =
    useState<BestSellerProductViewModel | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [wishlistedSlugs, setWishlistedSlugs] = useState<Set<string>>(
    () => new Set()
  );

  useEffect(() => {
    let active = true;

    async function syncWishlist() {
      const localSlugs = new Set(readStoredWishlist().map((entry) => entry.slug));
      setWishlistedSlugs(localSlugs);

      try {
        const res = await fetch("/api/storefront/wishlist", {
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          items?: Array<{ product?: { slug?: string } }>;
        };
        if (!active) return;
        if (data.authenticated && Array.isArray(data.items)) {
          setAuthenticated(true);
          const remoteSlugs = new Set<string>();
          for (const item of data.items) {
            if (item.product?.slug) {
              remoteSlugs.add(item.product.slug);
            }
          }
          setWishlistedSlugs(remoteSlugs);
        } else {
          setAuthenticated(false);
        }
      } catch {
        // Keep local wishlist state if API unreachable
      }
    }

    void syncWishlist();
    const onWishlistUpdated = () => {
      void syncWishlist();
    };
    window.addEventListener(WISHLIST_EVENT, onWishlistUpdated);
    return () => {
      active = false;
      window.removeEventListener(WISHLIST_EVENT, onWishlistUpdated);
    };
  }, []);

  async function handleAddToCart(product: BestSellerProductViewModel) {
    if (addingId === product.id) return;
    setAddingId(product.id);
    try {
      const res = await fetch("/api/storefront/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: product.defaultVariantId,
          slug: product.slug,
          quantity: 1,
        }),
      });
      if (res.ok) {
        setAddedId(product.id);
        window.dispatchEvent(new Event("sj:cart-updated"));
        window.setTimeout(() => {
          setAddedId((current) => (current === product.id ? null : current));
        }, 1500);
      }
    } finally {
      setAddingId((current) => (current === product.id ? null : current));
    }
  }

  async function handleToggleWishlist(product: BestSellerProductViewModel) {
    const productId = product.productId ?? product.id;
    const isCurrentlyWishlisted = wishlistedSlugs.has(product.slug);

    if (authenticated && productId) {
      try {
        const res = isCurrentlyWishlisted
          ? await fetch(
              `/api/storefront/wishlist/${encodeURIComponent(productId)}`,
              { method: "DELETE" }
            )
          : await fetch("/api/storefront/wishlist", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId }),
            });
        if (res.ok) {
          setWishlistedSlugs((prev) => {
            const next = new Set(prev);
            if (isCurrentlyWishlisted) {
              next.delete(product.slug);
            } else {
              next.add(product.slug);
            }
            return next;
          });
          window.dispatchEvent(new Event(WISHLIST_EVENT));
          return;
        }
      } catch {
        // Fall through to local fallback below
      }
    }

    const current = readStoredWishlist();
    const exists = current.some((entry) => entry.slug === product.slug);
    const next = exists
      ? current.filter((entry) => entry.slug !== product.slug)
      : [
          {
            id: product.id,
            productId: product.productId,
            slug: product.slug,
            name: product.name,
            formattedPrice: product.formattedPrice,
            imageSrc: product.imageSrc,
            imageAlt: product.imageAlt,
            href: product.href,
          },
          ...current,
        ];

    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures in restricted browsing contexts
    }

    setWishlistedSlugs(new Set(next.map((entry) => entry.slug)));
    window.dispatchEvent(new Event(WISHLIST_EVENT));
  }

  return (
    <>
      <div className={styles.grid}>
        {products.map((product) => {
          const isAdded = addedId === product.id;
          const isAdding = addingId === product.id;
          const isWishlisted = wishlistedSlugs.has(product.slug);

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
                  suppressHydrationWarning
                  className={styles.quickViewButton}
                  onClick={() => setQuickViewProduct(product)}
                >
                  Quick View
                </button>
              </div>

              <div className={styles.cardInfo}>
                <div className={styles.titleRow}>
                  <Link href={product.href} className={styles.titleLink}>
                    <h3 className={styles.productName}>{product.name}</h3>
                  </Link>

                  <button
                    type="button"
                    suppressHydrationWarning
                    className={
                      isWishlisted
                        ? `${styles.wishlistButton} ${styles.wishlistButtonActive}`
                        : styles.wishlistButton
                    }
                    aria-label={
                      isWishlisted
                        ? `Remove ${product.name} from wishlist`
                        : `Add ${product.name} to wishlist`
                    }
                    aria-pressed={isWishlisted}
                    onClick={() => void handleToggleWishlist(product)}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill={isWishlisted ? "currentColor" : "none"}
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                    </svg>
                  </button>
                </div>

                <Link href={product.href} className={styles.priceLink}>
                  <p className={styles.productPrice}>
                    {product.formattedPrice}
                  </p>
                </Link>

                <button
                  type="button"
                  suppressHydrationWarning
                  className={styles.addToCartButton}
                  disabled={isAdding}
                  onClick={() => void handleAddToCart(product)}
                >
                  <span className={styles.addToCartLabel}>
                    {isAdded
                      ? "Added to Cart"
                      : isAdding
                        ? "Adding..."
                        : "Add to Cart"}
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
