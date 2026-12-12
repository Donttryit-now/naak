"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { CategoryAudience, CategoryCardViewModel } from "../types";
import styles from "./shop-by-category-section.module.css";

interface CategoryShowcaseProps {
  headingId: string;
  heading: string;
  defaultAudience: CategoryAudience;
  categoriesByAudience: Record<CategoryAudience, CategoryCardViewModel[]>;
}

const AUDIENCE_OPTIONS: readonly { value: CategoryAudience; label: string }[] = [
  { value: "women", label: "WOMEN" },
  { value: "men", label: "MEN" },
];

export function CategoryShowcase({
  headingId,
  heading,
  defaultAudience,
  categoriesByAudience,
}: CategoryShowcaseProps) {
  const [audience, setAudience] = useState<CategoryAudience>(defaultAudience);
  const categories = categoriesByAudience[audience] ?? [];

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      setAudience((current) => (current === "women" ? "men" : "women"));
    }
  }

  return (
    <>
      <div className={styles.headerRow}>
        <h2 id={headingId} className={styles.heading}>
          {heading}
        </h2>

        <div className={styles.toggleRow}>
          <div
            role="radiogroup"
            aria-label="Filter categories by audience"
            className={styles.toggleGroup}
            onKeyDown={handleKeyDown}
          >
            {AUDIENCE_OPTIONS.map((option) => {
              const isSelected = audience === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`${styles.toggleOption} ${
                    isSelected ? styles.toggleOptionActive : ""
                  }`}
                  onClick={() => setAudience(option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className={styles.grid}>
        {categories.map((category) => (
          <div key={category.id} className={styles.gridItem}>
            <Link href={category.href} className={styles.card}>
              <div className={styles.imageWrapper}>
                <Image
                  src={category.imageSrc}
                  alt={category.imageAlt}
                  fill
                  loading="lazy"
                  sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
                  className={styles.image}
                />
                <div className={styles.cardOverlay}>
                  <h3 className={styles.cardTitle}>
                    <span className={styles.cardTitleText}>
                      {category.label}
                    </span>
                  </h3>
                </div>
              </div>
            </Link>
          </div>
        ))}
      </div>
    </>
  );
}
