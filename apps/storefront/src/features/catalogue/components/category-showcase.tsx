"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { CategoryCardViewModel } from "../types";
import styles from "./shop-by-category-section.module.css";

interface CategoryShowcaseProps {
  categories: CategoryCardViewModel[];
}

export function CategoryShowcase({ categories }: CategoryShowcaseProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const hasActive = activeId !== null;

  function handleRowBlur(event: React.FocusEvent<HTMLDivElement>) {
    if (!rowRef.current?.contains(event.relatedTarget as Node | null)) {
      setActiveId(null);
    }
  }

  return (
    <div
      ref={rowRef}
      className={styles.cardsRow}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") {
          setActiveId(null);
        }
      }}
      onBlur={handleRowBlur}
    >
      {categories.map((category) => {
        const isActive = activeId === category.id;
        const isCompressed = hasActive && !isActive;

        return (
          <article
            key={category.id}
            className={`${styles.cardSlot} ${
              isActive ? styles.cardSlotActive : ""
            } ${isCompressed ? styles.cardSlotCompressed : ""}`}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") {
                setActiveId(category.id);
              }
            }}
            onFocus={() => setActiveId(category.id)}
            onClick={(event) => {
              if (
                window.matchMedia("(hover: none)").matches &&
                !(event.target as HTMLElement).closest("a")
              ) {
                setActiveId((current) =>
                  current === category.id ? null : category.id
                );
              }
            }}
          >
            <Image
              src={category.imageSrc}
              alt={category.imageAlt}
              fill
              loading="lazy"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 60vw, 65vw"
              className={styles.image}
            />
            <div className={styles.scrim} aria-hidden="true" />

            <div className={styles.cardContent}>
              <div className={styles.cardHeader}>
                <h3 className={styles.cardTitle}>
                  <Link href={category.href} className={styles.cardTitleLink}>
                    {category.label}
                  </Link>
                </h3>
              </div>

              <div
                className={styles.subcategoriesPanel}
                aria-hidden={!isActive}
              >
                <div className={styles.subcategoriesInner}>
                  <ul className={styles.subcategoryGrid}>
                    {category.subcategories.map((sub) => (
                      <li key={sub.id}>
                        <Link
                          href={sub.href}
                          tabIndex={isActive ? 0 : -1}
                          className={styles.subCard}
                        >
                          <div className={styles.subCardMedia}>
                            <Image
                              src={sub.imageSrc}
                              alt={sub.imageAlt}
                              fill
                              loading="lazy"
                              sizes="(max-width: 768px) 44vw, 180px"
                              className={styles.subCardImage}
                            />
                          </div>
                          <span className={styles.subCardTitle}>
                            {sub.label}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
