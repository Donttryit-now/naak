"use client";

import { useEffect, useState } from "react";
import type { ProductVariantOptionViewModel } from "../types";
import styles from "./product-detail-section.module.css";

interface ProductPurchaseControlsProps {
  productId?: string;
  slug?: string;
  sizeOptions: string[];
  variants?: ProductVariantOptionViewModel[];
}

export function ProductPurchaseControls({
  productId,
  slug,
  sizeOptions,
  variants,
}: ProductPurchaseControlsProps) {
  const [selectedSize, setSelectedSize] = useState(sizeOptions[0] ?? "");
  const [quantity, setQuantity] = useState(1);
  const [wishlisted, setWishlisted] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const [adding, setAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void (async () => {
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
          setWishlisted(
            data.items.some((entry) => entry.product?.slug === slug)
          );
        }
      } catch {
        // Ignore network errors on initial hydration
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  const selectedVariant = variants?.find((v) => v.label === selectedSize) ?? variants?.[0];

  async function handleAddToCart() {
    if (adding) return;
    setErrorMsg("");
    setAdding(true);
    try {
      const res = await fetch("/api/storefront/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: selectedVariant?.id,
          slug,
          quantity,
        }),
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setErrorMsg(payload?.error?.message ?? "Unable to add item to cart.");
        return;
      }
      setAddedToCart(true);
      window.dispatchEvent(new Event("sj:cart-updated"));
      window.setTimeout(() => setAddedToCart(false), 1800);
    } catch {
      setErrorMsg("Network error while adding to cart.");
    } finally {
      setAdding(false);
    }
  }

  async function handleToggleWishlist() {
    if (!authenticated || !productId) {
      setWishlisted((prev) => !prev);
      return;
    }
    try {
      const res = wishlisted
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
        setWishlisted((prev) => !prev);
        window.dispatchEvent(new Event("sj:wishlist-updated"));
      }
    } catch {
      // Keep previous state on network failure
    }
  }

  return (
    <div className={styles.purchaseBlock}>
      {sizeOptions.length > 0 ? (
        <div className={styles.variantGroup}>
          <div className={styles.variantHeader}>
            <span className={styles.variantLabel}>Size</span>
            <span className={styles.variantSelected}>{selectedSize}</span>
          </div>
          <div
            className={styles.variantList}
            role="radiogroup"
            aria-label="Select size"
          >
            {sizeOptions.map((option) => {
              const active = selectedSize === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`${styles.variantChip} ${
                    active ? styles.variantChipActive : ""
                  }`}
                  onClick={() => setSelectedSize(option)}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className={styles.controlsRow}>
        <div
          className={styles.quantityBox}
          role="group"
          aria-label="Quantity"
        >
          <button
            type="button"
            className={styles.qtyButton}
            aria-label="Decrease quantity"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
          >
            −
          </button>
          <span className={styles.qtyValue} aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            className={styles.qtyButton}
            aria-label="Increase quantity"
            onClick={() => setQuantity((q) => q + 1)}
          >
            +
          </button>
        </div>

        <button
          type="button"
          className={`${styles.wishlistButton} ${
            wishlisted ? styles.wishlistActive : ""
          }`}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={wishlisted}
          onClick={() => void handleToggleWishlist()}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill={wishlisted ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 20.25s-7.25-4.65-9-9.25C1.85 8 3.6 4.75 6.95 4.75c2.05 0 3.75 1.15 5.05 2.85 1.3-1.7 3-2.85 5.05-2.85 3.35 0 5.1 3.25 3.95 6.25-1.75 4.6-9 9.25-9 9.25Z" />
          </svg>
        </button>
      </div>

      <button
        type="button"
        className={styles.addToCartPrimary}
        disabled={adding}
        onClick={() => void handleAddToCart()}
      >
        {addedToCart
          ? "Added to Cart"
          : adding
            ? "Adding..."
            : "Add to Cart"}
      </button>

      {errorMsg ? (
        <p role="alert" style={{ color: "#b91c1c", fontSize: 13, marginTop: 8 }}>
          {errorMsg}
        </p>
      ) : null}
    </div>
  );
}
