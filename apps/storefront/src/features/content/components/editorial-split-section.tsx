import Image from "next/image";
import Link from "next/link";
import type { EditorialSplitViewModel } from "../types";
import styles from "./editorial-split-section.module.css";

interface EditorialSplitSectionProps {
  data: EditorialSplitViewModel | null;
}

export function EditorialSplitSection({ data }: EditorialSplitSectionProps) {
  if (!data || data.panels.length === 0) {
    return null;
  }

  return (
    <section className={styles.section} aria-label="Featured collections">
      <div
        className={styles.grid}
        style={
          data.panels.length === 1
            ? { gridTemplateColumns: "1fr" }
            : undefined
        }
      >
        {data.panels.map((panel) => {
          const headingId = `editorial-panel-${panel.id}`;
          return (
            <div
              key={panel.id}
              className={styles.panel}
              aria-labelledby={headingId}
            >
              <Image
                src={panel.imageSrc}
                alt={panel.imageAlt}
                fill
                loading="lazy"
                sizes="(max-width: 768px) 100vw, 50vw"
                className={styles.image}
              />
              <div className={styles.overlay}>
                <h2 id={headingId} className={styles.heading}>
                  {panel.heading}
                </h2>
                <Link href={panel.ctaHref} className={styles.ctaButton}>
                  <span className={styles.ctaLabel}>{panel.ctaLabel}</span>
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
