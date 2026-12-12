import Image from "next/image";
import Link from "next/link";
import type { FeatureBannerViewModel } from "../types";
import styles from "./feature-banner-section.module.css";

interface FeatureBannerSectionProps {
  data: FeatureBannerViewModel | null;
}

export function FeatureBannerSection({ data }: FeatureBannerSectionProps) {
  if (!data) {
    return null;
  }

  const headingId = `feature-banner-heading-${data.id}`;

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <div className={styles.frame}>
        <Image
          src={data.imageSrc}
          alt={data.imageAlt}
          fill
          loading="lazy"
          sizes="(max-width: 768px) 100vw, 1521px"
          className={styles.image}
        />
        <div className={styles.overlay}>
          <div className={styles.contentBox}>
            <h2 id={headingId} className={styles.heading}>
              {data.heading}
            </h2>
            <Link
              href={data.ctaHref}
              className={styles.ctaButton}
              aria-label={data.ctaAriaLabel}
            >
              <span className={styles.ctaLabel}>{data.ctaLabel}</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
