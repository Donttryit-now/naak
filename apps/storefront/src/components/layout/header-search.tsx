"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SearchIcon } from "./header-icons";
import styles from "./site-header.module.css";

export function HeaderSearch({
  placeholder = "Search Products...",
}: {
  placeholder?: string;
}) {
  const inputId = useId();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);

  const showClear = isFocused || query.length > 0;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  }

  function handleClear() {
    setQuery("");
    inputRef.current?.focus();
  }

  function handleBlur(event: React.FocusEvent<HTMLDivElement>) {
    if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
      setIsFocused(false);
    }
  }

  return (
    <form
      role="search"
      aria-label="Product search"
      className={styles.searchForm}
      onSubmit={handleSubmit}
    >
      <div
        ref={containerRef}
        className={styles.searchBox}
        onFocus={() => setIsFocused(true)}
        onBlur={handleBlur}
      >
        <label htmlFor={inputId} className="visually-hidden">
          Search
        </label>
        <SearchIcon className={styles.searchIcon} />
        <input
          ref={inputRef}
          id={inputId}
          name="q"
          type="search"
          role="combobox"
          aria-expanded={isFocused}
          autoComplete="off"
          placeholder={placeholder}
          value={query}
          suppressHydrationWarning
          onChange={(event) => setQuery(event.target.value)}
          className={styles.searchInput}
        />
        {showClear ? (
          <button
            type="button"
            className={styles.clearButton}
            aria-label="Clear search"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClear}
          >
            Clear
          </button>
        ) : null}
      </div>
    </form>
  );
}
