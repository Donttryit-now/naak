"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { CloseIcon, MenuIcon, SearchIcon } from "./header-icons";
import { HeaderSearch } from "./header-search";
import styles from "./site-header.module.css";

const MOBILE_NAV_LINKS = [
  { href: "/collections/all", label: "Collections" },
  { href: "/categories/all", label: "Categories" },
  { href: "/silver-guide", label: "Silver Guide" },
  { href: "/jewellery-care", label: "Jewellery Care" },
  { href: "/about", label: "About" },
] as const;

export function MobileHeaderControls() {
  const searchPanelId = useId();
  const menuPanelId = useId();
  const [activePanel, setActivePanel] = useState<"none" | "search" | "menu">(
    "none"
  );

  const isSearchOpen = activePanel === "search";
  const isMenuOpen = activePanel === "menu";

  return (
    <>
      <div className={styles.mobileControls}>
        <button
          type="button"
          className={styles.mobileIconButton}
          aria-label="Menu"
          aria-expanded={isMenuOpen}
          aria-controls={menuPanelId}
          suppressHydrationWarning
          onClick={() =>
            setActivePanel((current) => (current === "menu" ? "none" : "menu"))
          }
        >
          {isMenuOpen ? (
            <CloseIcon className={styles.actionIcon} />
          ) : (
            <MenuIcon className={styles.actionIcon} />
          )}
        </button>

        <button
          type="button"
          className={styles.mobileIconButton}
          aria-label="Search"
          aria-expanded={isSearchOpen}
          aria-controls={searchPanelId}
          suppressHydrationWarning
          onClick={() =>
            setActivePanel((current) =>
              current === "search" ? "none" : "search"
            )
          }
        >
          <SearchIcon className={styles.actionIcon} />
        </button>
      </div>

      {isSearchOpen ? (
        <div id={searchPanelId} className={styles.mobileSearchPanel}>
          <HeaderSearch />
        </div>
      ) : null}

      {isMenuOpen ? (
        <nav
          id={menuPanelId}
          aria-label="Mobile"
          className={styles.mobileMenuPanel}
        >
          <ul className={styles.mobileMenuList}>
            {MOBILE_NAV_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={styles.mobileMenuLink}
                  onClick={() => setActivePanel("none")}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </>
  );
}
