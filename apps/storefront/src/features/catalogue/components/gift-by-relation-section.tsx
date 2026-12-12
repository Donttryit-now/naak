import Image from "next/image";
import Link from "next/link";
import type { GiftByRelationViewModel } from "../types";
import styles from "./gift-by-relation-section.module.css";

interface GiftByRelationSectionProps {
  data: GiftByRelationViewModel | null;
}

const SLOT_CLASSES = [
  styles.slotLeftTop,
  styles.slotLeftBottom,
  styles.slotCenterTop,
  styles.slotCenterBottom,
  styles.slotRightTop,
  styles.slotRightBottom,
] as const;

export function GiftByRelationSection({ data }: GiftByRelationSectionProps) {
  if (!data || data.relations.length === 0) {
    return null;
  }

  const headingId = "gift-for-relation-heading";

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <div className={styles.surroundGrid}>
        <div className={styles.centerTitle}>
          <h2 id={headingId} className={styles.heading}>
            {data.heading}
          </h2>
        </div>

        {data.relations.slice(0, 6).map((relation, index) => (
          <Link
            key={relation.id}
            href={relation.href}
            className={`${styles.card} ${SLOT_CLASSES[index] ?? ""}`}
          >
            <div className={styles.imageWrapper}>
              <Image
                src={relation.imageSrc}
                alt={relation.imageAlt}
                fill
                loading="lazy"
                sizes="(max-width: 768px) 50vw, 33vw"
                className={styles.image}
              />
              <div className={styles.overlay}>
                <h3 className={styles.roleTitle}>
                  <span className={styles.roleTitleText}>
                    {relation.roleLabel}
                  </span>
                </h3>
                <p className={styles.tagline}>{relation.tagline}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
