"use client";

import Image from "next/image";
import Link from "next/link";
import { useCart } from "../state/use-cart";
import type { CartPageViewModel } from "../types";
import styles from "./cart-section.module.css";

interface CartSectionProps {
  initialCart: CartPageViewModel;
}

export function CartSection({ initialCart }: CartSectionProps) {
  const {
    items,
    summaryLines,
    rateSnapshotExpired,
    isMutating,
    errorMsg,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart(initialCart);

  const headingId = "shopping-cart-heading";
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/" className={styles.breadcrumbLink}>
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <span className={styles.breadcrumbCurrent}>Cart</span>
      </nav>

      <div className={styles.headerRow}>
        <div className={styles.titleBlock}>
          <h1 id={headingId} className={styles.heading}>
            Shopping Cart
          </h1>
          <p className={styles.countText}>
            {totalCount} {totalCount === 1 ? "item" : "items"}
          </p>
        </div>

        <Link href="/collections/all" className={styles.continueLink}>
          Continue Shopping
        </Link>
      </div>

      {items.length === 0 ? (
        <div className={styles.emptyState}>
          <p className={styles.emptyTitle}>Your shopping cart is empty</p>
          <Link href="/collections/all" className={styles.exploreButton}>
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className={styles.layout}>
          {/* Left column: Cart line items */}
          <div className={styles.itemsColumn}>
            <ul className={styles.itemList}>
              {items.map((item) => (
                <li key={item.id} className={styles.itemRow}>
                  <Link href={item.href} className={styles.thumbLink}>
                    <div className={styles.thumbBox}>
                      <Image
                        src={item.imageSrc}
                        alt={item.imageAlt}
                        fill
                        sizes="104px"
                        className={styles.thumbImage}
                      />
                    </div>
                  </Link>

                  <div className={styles.itemDetails}>
                    <div className={styles.itemHeader}>
                      <Link href={item.href} className={styles.itemTitle}>
                        {item.name}
                      </Link>
                      <span className={styles.itemPrice}>
                        {item.formattedUnitPrice}
                      </span>
                    </div>

                    <div className={styles.itemMeta}>
                      <span>Size: {item.variantLabel}</span>
                      <span>{item.purityLabel}</span>
                      <span>Net Wt: {item.netWeightLabel}</span>
                      <span>SKU: {item.sku}</span>
                    </div>

                    <div className={styles.itemActions}>
                      <div
                        className={styles.quantityBox}
                        role="group"
                        aria-label={`Quantity for ${item.name}`}
                      >
                        <button
                          type="button"
                          className={styles.qtyButton}
                          aria-label={`Decrease quantity for ${item.name}`}
                          onClick={() =>
                            updateQuantity(item.id, item.quantity - 1)
                          }
                        >
                          −
                        </button>
                        <span className={styles.qtyValue} aria-live="polite">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          className={styles.qtyButton}
                          aria-label={`Increase quantity for ${item.name}`}
                          onClick={() =>
                            updateQuantity(item.id, item.quantity + 1)
                          }
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        className={styles.removeButton}
                        onClick={() => removeItem(item.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className={styles.listFooter}>
              <button
                type="button"
                className={styles.clearButton}
                onClick={clearCart}
              >
                Clear Cart
              </button>
            </div>
          </div>

          {/* Right column: Server-supplied Order Summary */}
          <aside className={styles.summaryColumn} aria-label="Order summary">
            <div className={styles.summaryCard}>
              <h2 className={styles.summaryHeading}>Order Summary</h2>

              <dl className={styles.summaryList}>
                {summaryLines.map((line) => (
                  <div
                    key={line.label}
                    className={`${styles.summaryRow} ${
                      line.isTotal ? styles.summaryRowTotal : ""
                    }`}
                  >
                    <dt className={styles.summaryLabel}>{line.label}</dt>
                    <dd className={styles.summaryValue}>
                      {line.formattedAmount}
                    </dd>
                  </div>
                ))}
              </dl>

              {rateSnapshotExpired ? (
                <p className={styles.recalcNote} role="status">
                  Silver rate snapshot expired. Live totals will refresh at
                  checkout.
                </p>
              ) : null}

              {errorMsg ? (
                <p className={styles.recalcNote} role="alert">
                  {errorMsg}
                </p>
              ) : null}

              <Link
                href="/checkout"
                className={styles.checkoutButton}
                aria-disabled={isMutating}
              >
                Proceed to Checkout
              </Link>

              <ul className={styles.trustNotes}>
                <li>BIS 925 Hallmarked Sterling Silver</li>
                <li>Insured pan-India delivery on all orders</li>
              </ul>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
