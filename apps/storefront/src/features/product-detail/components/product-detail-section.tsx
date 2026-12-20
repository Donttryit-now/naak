import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import type { ProductContentViewModel } from "../types";
import { ProductPricePanel } from "./product-price-panel";
import { ProductPurchaseControls } from "./product-purchase-controls";
import styles from "./product-detail-section.module.css";

interface ProductDetailSectionProps {
  product: ProductContentViewModel;
}

function PricePanelSkeleton() {
  return (
    <div className={styles.priceSkeleton} aria-hidden="true">
      <div className={styles.skeletonBarLg} />
      <div className={styles.skeletonBarSm} />
    </div>
  );
}

export function ProductDetailSection({ product }: ProductDetailSectionProps) {
  const headingId = `pdp-heading-${product.id}`;

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <div className={styles.layout}>
        {/* Left side: 2-column gallery with 443.56 x 554.45 (444 x 555) images */}
        <div className={styles.galleryColumn}>
          <div className={styles.galleryGrid}>
            {product.images.map((image, index) => (
              <div key={image.id} className={styles.galleryCell}>
                <div className={styles.galleryImageBox}>
                  <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    priority={index === 0}
                    fetchPriority={index === 0 ? "high" : undefined}
                    loading={index === 0 ? undefined : "lazy"}
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 444px"
                    className={styles.galleryImage}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right side: Product details */}
        <div className={styles.detailsColumn}>
          <nav className={styles.breadcrumb} aria-label="Breadcrumb">
            <Link href="/" className={styles.breadcrumbLink}>
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <Link href="/collections/all" className={styles.breadcrumbLink}>
              {product.categories[0] ?? "Silver Jewellery"}
            </Link>
          </nav>

          <h1 id={headingId} className={styles.title}>
            {product.name}
          </h1>

          <Suspense fallback={<PricePanelSkeleton />}>
            <ProductPricePanel slug={product.slug} />
          </Suspense>

          <ProductPurchaseControls
            productId={product.id}
            slug={product.slug}
            sizeOptions={product.sizeOptions}
            variants={product.variants}
          />

          <div className={styles.descriptionBlock}>
            <h2 className={styles.subHeading}>Description</h2>
            <p className={styles.descriptionText}>{product.description}</p>
          </div>

          <div className={styles.specsBlock}>
            <h2 className={styles.subHeading}>Jewellery Specifications</h2>
            <dl className={styles.specsList}>
              <div className={styles.specRow}>
                <dt className={styles.specLabel}>Purity</dt>
                <dd className={styles.specValue}>{product.purityLabel}</dd>
              </div>
              <div className={styles.specRow}>
                <dt className={styles.specLabel}>Hallmark</dt>
                <dd className={styles.specValue}>{product.hallmarkRef}</dd>
              </div>
              <div className={styles.specRow}>
                <dt className={styles.specLabel}>Gross Weight</dt>
                <dd className={styles.specValue}>
                  {product.weights.grossGrams}
                </dd>
              </div>
              <div className={styles.specRow}>
                <dt className={styles.specLabel}>Less Weight</dt>
                <dd className={styles.specValue}>
                  {product.weights.lessGrams}
                </dd>
              </div>
              <div className={styles.specRow}>
                <dt className={styles.specLabel}>Net Weight</dt>
                <dd className={styles.specValue}>
                  {product.weights.netGrams}
                </dd>
              </div>
              <div className={styles.specRow}>
                <dt className={styles.specLabel}>SKU</dt>
                <dd className={styles.specValue}>{product.sku}</dd>
              </div>
            </dl>
          </div>

          <div className={styles.metaList}>
            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>Categories: </span>
              <span className={styles.metaValue}>
                {product.categories.join(", ")}
              </span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>Tags: </span>
              <span className={styles.metaValue}>
                {product.tags.join(", ")}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
