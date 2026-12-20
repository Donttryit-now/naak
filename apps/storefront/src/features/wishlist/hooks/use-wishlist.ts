"use client";

import { useEffect, useState } from "react";
import type { WishlistItemViewModel } from "../types";

const WISHLIST_STORAGE_KEY = "sj:wishlist";
const WISHLIST_EVENT = "sj:wishlist-updated";

function isWishlistItem(value: unknown): value is WishlistItemViewModel {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as WishlistItemViewModel).id === "string" &&
    typeof (value as WishlistItemViewModel).slug === "string" &&
    typeof (value as WishlistItemViewModel).name === "string" &&
    typeof (value as WishlistItemViewModel).href === "string"
  );
}

function formatInrPaiseClient(amountMinor: number): string {
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
  return formatted.replace(/\.00$/, "");
}

export function useWishlist(initialItems: WishlistItemViewModel[]) {
  const [items, setItems] = useState<WishlistItemViewModel[]>(initialItems);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;

    async function syncFromSource() {
      try {
        const res = await fetch("/api/storefront/wishlist", {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as {
            authenticated?: boolean;
            items?: Array<{
              product: {
                id: string;
                slug: string;
                title: string;
                inStock: boolean;
                thumbnailR2Key: string | null;
                indicativePrice: { amountMinor: number };
              };
            }>;
          };
          if (!active) return;
          if (data.authenticated && Array.isArray(data.items)) {
            setAuthenticated(true);
            setItems(
              data.items.map((entry) => {
                const key = entry.product.thumbnailR2Key;
                const src =
                  key && (key.startsWith("/") || key.startsWith("http"))
                    ? key
                    : "/images/hero-silver.jpg";
                return {
                  id: entry.product.id,
                  productId: entry.product.id,
                  slug: entry.product.slug,
                  name: entry.product.title,
                  formattedPrice: formatInrPaiseClient(
                    entry.product.indicativePrice.amountMinor
                  ),
                  imageSrc: src,
                  imageAlt: entry.product.title,
                  href: `/products/${entry.product.slug}`,
                  availability: entry.product.inStock
                    ? "In Stock"
                    : "Out of Stock",
                };
              })
            );
            return;
          }
          setAuthenticated(false);
        }
      } catch {
        // Fallback to localStorage below
      }

      try {
        const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
        if (raw === null) {
          return;
        }
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed) && active) {
          setItems(parsed.filter(isWishlistItem));
        }
      } catch {
        // Ignore storage failures in restricted browsing contexts
      }
    }

    void syncFromSource();
    const onUpdate = () => {
      void syncFromSource();
    };
    window.addEventListener(WISHLIST_EVENT, onUpdate);
    return () => {
      active = false;
      window.removeEventListener(WISHLIST_EVENT, onUpdate);
    };
  }, []);

  async function clearWishlist() {
    if (authenticated) {
      await Promise.all(
        items.map((entry) =>
          fetch(
            `/api/storefront/wishlist/${encodeURIComponent(entry.productId ?? entry.id)}`,
            { method: "DELETE" }
          )
        )
      );
      setItems([]);
      window.dispatchEvent(new Event(WISHLIST_EVENT));
      return;
    }

    setItems([]);
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify([]));
    } catch {
      // Ignore storage failures
    }
    window.dispatchEvent(new Event(WISHLIST_EVENT));
  }

  async function toggleItem(item: WishlistItemViewModel) {
    const productId = item.productId ?? item.id;
    const exists = items.some((entry) => entry.slug === item.slug);
    if (authenticated && productId) {
      if (exists) {
        await fetch(
          `/api/storefront/wishlist/${encodeURIComponent(productId)}`,
          { method: "DELETE" }
        );
      } else {
        await fetch("/api/storefront/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId }),
        });
      }
      window.dispatchEvent(new Event(WISHLIST_EVENT));
      return;
    }

    const next = exists
      ? items.filter((entry) => entry.slug !== item.slug)
      : [item, ...items];
    setItems(next);
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
    window.dispatchEvent(new Event(WISHLIST_EVENT));
  }

  return {
    items,
    clearWishlist,
    toggleItem,
  };
}
