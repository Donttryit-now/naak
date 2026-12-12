import Image from "next/image";
import Link from "next/link";
import type { HeroSectionViewModel } from "../types";
import styles from "./hero-section.module.css";

interface HeroSectionProps {
  hero: HeroSectionViewModel | null;
}

export function HeroSection({ hero }: HeroSectionProps) {
  if (!hero) {
    return null;
  }

  const headingId = `hero-heading-${hero.id}`;

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <div className={styles.frame}>
        <Image
          src={hero.imageSrc}
          alt={hero.imageAlt}
          fill
          priority
          fetchPriority="high"
          sizes="(max-width: 768px) 100vw, 1521px"
          className={styles.image}
        />
        <div className={styles.overlay}>
          <h1 id={headingId} className={styles.heading}>
            {hero.heading}
          </h1>
          {hero.subheading ? (
            <p className={styles.subheading}>{hero.subheading}</p>
          ) : null}
          {hero.ctaLabel && hero.ctaHref ? (
            <Link href={hero.ctaHref} className={styles.cta}>
              {hero.ctaLabel}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
