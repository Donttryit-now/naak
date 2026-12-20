"use client";

import { useEffect, useState } from "react";
import type { CartViewResponse } from "@silver/api-contracts";
import type {
  CartLineItemViewModel,
  CartPageViewModel,
  CartSummaryLineViewModel,
} from "../types";

function formatInrPaiseClient(amountMinor: number): string {
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
  return formatted.replace(/\.00$/, "");
}

function mapWireCartClient(cart: CartViewResponse): CartPageViewModel {
  const priceByVariant = new Map<string, number>();
  for (const ql of cart.quote?.lines ?? []) {
    priceByVariant.set(ql.variantId, ql.lineTotal.amountMinor);
  }

  const items: CartLineItemViewModel[] = cart.items.map((item) => {
    const lineTotalMinor = priceByVariant.get(item.variantId);
    const unitMinor =
      lineTotalMinor !== undefined && item.quantity > 0
        ? Math.round(lineTotalMinor / item.quantity)
        : 0;
    const purityLabel =
      item.purity === "999"
        ? "999 Fine Silver"
        : item.purity === "990"
          ? "990 Pure Silver"
          : "925 Sterling Silver";

    return {
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      slug: item.productSlug,
      sku: item.skuCode,
      name: item.productTitle,
      variantLabel: item.variantTitle,
      purityLabel,
      netWeightLabel: `${(item.unitWeight.netMg / 1000).toFixed(2)} g`,
      quantity: item.quantity,
      formattedUnitPrice:
        unitMinor > 0 ? formatInrPaiseClient(unitMinor) : "Price at checkout",
      imageSrc: "/images/hero-silver.jpg",
      imageAlt: item.productTitle,
      href: `/products/${item.productSlug}`,
    };
  });

  const summaryLines: CartSummaryLineViewModel[] = [];
  if (cart.quote) {
    summaryLines.push({
      label: "Subtotal",
      formattedAmount: formatInrPaiseClient(cart.quote.subtotal.amountMinor),
    });
    if (cart.quote.discountTotal.amountMinor > 0) {
      summaryLines.push({
        label: "Discount",
        formattedAmount: `-${formatInrPaiseClient(cart.quote.discountTotal.amountMinor)}`,
      });
    }
    summaryLines.push({
      label: "Insured Shipping",
      formattedAmount:
        cart.quote.shippingFee.amountMinor === 0
          ? "Free"
          : formatInrPaiseClient(cart.quote.shippingFee.amountMinor),
    });
    const totalTax =
      cart.quote.cgstTotal.amountMinor +
      cart.quote.sgstTotal.amountMinor +
      cart.quote.igstTotal.amountMinor;
    if (totalTax > 0) {
      summaryLines.push({
        label: "GST (3%)",
        formattedAmount: formatInrPaiseClient(totalTax),
      });
    }
    summaryLines.push({
      label: "Total (incl. GST)",
      formattedAmount: formatInrPaiseClient(cart.quote.grandTotal.amountMinor),
      isTotal: true,
    });
  }

  return {
    cartId: cart.id,
    rateSnapshotExpired: cart.rateSnapshotExpired,
    couponCode: cart.couponCode,
    pincode: cart.pincode,
    items,
    summaryLines,
  };
}

export function useCart(initialCart: CartPageViewModel) {
  const [items, setItems] = useState<CartLineItemViewModel[]>(initialCart.items);
  const [summaryLines, setSummaryLines] = useState<CartSummaryLineViewModel[]>(
    initialCart.summaryLines
  );
  const [rateSnapshotExpired, setRateSnapshotExpired] = useState<boolean>(
    Boolean(initialCart.rateSnapshotExpired)
  );
  const [isMutating, setIsMutating] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function refreshCart() {
    try {
      const res = await fetch("/api/storefront/cart", { cache: "no-store" });
      if (!res.ok) return;
      const wire = (await res.json()) as CartViewResponse;
      const mapped = mapWireCartClient(wire);
      setItems(mapped.items);
      setSummaryLines(mapped.summaryLines);
      setRateSnapshotExpired(Boolean(mapped.rateSnapshotExpired));
    } catch {
      // Keep current cart UI on transient errors
    }
  }

  useEffect(() => {
    void refreshCart();
    const onCartUpdated = () => {
      void refreshCart();
    };
    window.addEventListener("sj:cart-updated", onCartUpdated);
    return () => {
      window.removeEventListener("sj:cart-updated", onCartUpdated);
    };
  }, []);

  async function updateQuantity(itemId: string, nextQuantity: number) {
    const clamped = Math.max(1, nextQuantity);
    setErrorMsg("");
    setIsMutating(true);
    try {
      const res = await fetch(
        `/api/storefront/cart/items/${encodeURIComponent(itemId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity: clamped }),
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setErrorMsg(err?.error?.message ?? "Unable to update item quantity.");
        return;
      }
      const wire = (await res.json()) as CartViewResponse;
      const mapped = mapWireCartClient(wire);
      setItems(mapped.items);
      setSummaryLines(mapped.summaryLines);
      setRateSnapshotExpired(Boolean(mapped.rateSnapshotExpired));
    } finally {
      setIsMutating(false);
    }
  }

  async function removeItem(itemId: string) {
    setErrorMsg("");
    setIsMutating(true);
    try {
      const res = await fetch(
        `/api/storefront/cart/items/${encodeURIComponent(itemId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) return;
      const wire = (await res.json()) as CartViewResponse;
      const mapped = mapWireCartClient(wire);
      setItems(mapped.items);
      setSummaryLines(mapped.summaryLines);
      setRateSnapshotExpired(Boolean(mapped.rateSnapshotExpired));
    } finally {
      setIsMutating(false);
    }
  }

  async function clearCart() {
    setErrorMsg("");
    setIsMutating(true);
    try {
      for (const item of items) {
        await fetch(
          `/api/storefront/cart/items/${encodeURIComponent(item.id)}`,
          { method: "DELETE" }
        );
      }
      await refreshCart();
    } finally {
      setIsMutating(false);
    }
  }

  return {
    items,
    summaryLines,
    rateSnapshotExpired,
    isMutating,
    errorMsg,
    updateQuantity,
    removeItem,
    clearCart,
  };
}
