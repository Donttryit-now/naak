"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { BestSellerProductViewModel } from "../types";
import styles from "./quick-view-modal.module.css";

interface QuickViewModalProps {
  product: BestSellerProductViewModel | null;
  onClose: () => void;
}

export function QuickViewModal({ product, onClose }: QuickViewModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [quantity, setQuantity] = useState(1);
  const [wishlisted, setWishlisted] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (product) {
      setQuantity(1);
      setAddedToCart(false);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [product]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    function handleClose() {
      if (dialog) {
        dialog.returnValue = "";
      }
      onClose();
    }

    dialog.addEventListener("close", handleClose);

    // Light-dismiss fallback for browsers without native closedby="any"
    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      let pressedOutside = false;

      const isOutside = (event: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };

      const onPointerDown = (event: PointerEvent) => {
        pressedOutside = isOutside(event);
      };

      const onPointerUp = (event: PointerEvent) => {
        if (pressedOutside && isOutside(event)) {
          dialog.close();
        }
        pressedOutside = false;
      };

      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);

      return () => {
        dialog.removeEventListener("close", handleClose);
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
    };
  }, [onClose]);

  async function handleAddToCart() {
    if (!product || adding) return;
    setAdding(true);
    try {
      const res = await fetch("/api/storefront/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: product.defaultVariantId,
          slug: product.slug,
          quantity,
        }),
      });
      if (res.ok) {
        setAddedToCart(true);
        window.dispatchEvent(new Event("sj:cart-updated"));
        window.setTimeout(() => setAddedToCart(false), 1800);
      }
    } finally {
      setAdding(false);
    }
  }

  const availability = product?.availability ?? "In Stock";
  const categories = product?.categories ?? ["925 Sterling Silver", "Jewellery"];
  const tags = product?.tags ?? ["Hallmarked 925", "Handcrafted", "Silver"];

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      {product ? (
        <div className={styles.layout}>
          <div className={styles.mediaWrapper}>
            <div className={styles.mediaBox}>
              <Image
                src={product.imageSrc}
                alt={product.imageAlt}
                fill
                sizes="(max-width: 768px) 100vw, 460px"
                className={styles.mediaImage}
              />
            </div>
          </div>

          <div className={styles.detailsCol}>
            <button
              type="button"
              className={styles.closeButton}
              aria-label="Close quick view"
              autoFocus
              onClick={() => dialogRef.current?.close()}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="5" y1="5" x2="19" y2="19" />
                <line x1="19" y1="5" x2="5" y2="19" />
              </svg>
            </button>

            <h1 id={titleId} className={styles.title}>
              {product.name}
            </h1>

            <div className={styles.price}>{product.formattedPrice}</div>

            <div className={styles.controlsRow}>
              <div className={styles.quantityBox} role="group" aria-label="Quantity">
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
                onClick={() => setWishlisted((prev) => !prev)}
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

            <div className={styles.metaList}>
              <div className={styles.metaRow}>
                <span className={styles.metaLabel}>Availability: </span>
                <span className={styles.metaValue}>{availability}</span>
              </div>
              <div className={styles.metaRow}>
                <span className={styles.metaLabel}>Categories: </span>
                <span className={styles.metaValue}>{categories.join(", ")}</span>
              </div>
              <div className={styles.metaRow}>
                <span className={styles.metaLabel}>Tags: </span>
                <span className={styles.metaValue}>{tags.join(", ")}</span>
              </div>
            </div>

            <Link
              href={product.href}
              className={styles.detailsLink}
              onClick={() => dialogRef.current?.close()}
            >
              View full details
            </Link>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
