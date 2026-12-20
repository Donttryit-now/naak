import type { CartViewResponse } from "@silver/api-contracts";
import {
  formatInrPaise,
  formatPurityLabel,
  formatWeightMg,
} from "../../lib/config/api";
import { fetchActiveCart } from "../../lib/server/dal/private/cart";
import type {
  CartLineItemViewModel,
  CartPageViewModel,
  CartSummaryLineViewModel,
} from "./types";

export function mapWireCartToViewModel(cart: CartViewResponse): CartPageViewModel {
  const quoteLines = cart.quote?.lines ?? [];
  const priceByVariant = new Map<string, number>();
  for (const ql of quoteLines) {
    priceByVariant.set(ql.variantId, ql.lineTotal.amountMinor);
  }

  const items: CartLineItemViewModel[] = cart.items.map((item) => {
    const lineTotalMinor = priceByVariant.get(item.variantId);
    const unitMinor =
      lineTotalMinor !== undefined && item.quantity > 0
        ? Math.round(lineTotalMinor / item.quantity)
        : 0;

    return {
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      slug: item.productSlug,
      sku: item.skuCode,
      name: item.productTitle,
      variantLabel: item.variantTitle,
      purityLabel: formatPurityLabel(item.purity),
      netWeightLabel: formatWeightMg(item.unitWeight.netMg),
      quantity: item.quantity,
      formattedUnitPrice: unitMinor > 0 ? formatInrPaise(unitMinor) : "Price at checkout",
      imageSrc: "/images/hero-silver.jpg",
      imageAlt: item.productTitle,
      href: `/products/${item.productSlug}`,
    };
  });

  const summaryLines: CartSummaryLineViewModel[] = [];
  if (cart.quote) {
    summaryLines.push({
      label: "Subtotal",
      formattedAmount: formatInrPaise(cart.quote.subtotal.amountMinor),
    });
    if (cart.quote.discountTotal.amountMinor > 0) {
      summaryLines.push({
        label: "Discount",
        formattedAmount: `-${formatInrPaise(cart.quote.discountTotal.amountMinor)}`,
      });
    }
    summaryLines.push({
      label: "Insured Shipping",
      formattedAmount:
        cart.quote.shippingFee.amountMinor === 0
          ? "Free"
          : formatInrPaise(cart.quote.shippingFee.amountMinor),
    });
    const totalTax =
      cart.quote.cgstTotal.amountMinor +
      cart.quote.sgstTotal.amountMinor +
      cart.quote.igstTotal.amountMinor;
    if (totalTax > 0) {
      summaryLines.push({
        label: "GST (3%)",
        formattedAmount: formatInrPaise(totalTax),
      });
    }
    summaryLines.push({
      label: "Total (incl. GST)",
      formattedAmount: formatInrPaise(cart.quote.grandTotal.amountMinor),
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

/**
 * Initial cart items and server-supplied totals from backend D1 (/v1/cart).
 * All pricing and GST calculations originate exclusively from the backend.
 */
export async function getInitialCartData(): Promise<CartPageViewModel> {
  try {
    const { cart } = await fetchActiveCart();
    return mapWireCartToViewModel(cart);
  } catch {
    return {
      cartId: null,
      rateSnapshotExpired: false,
      items: [],
      summaryLines: [],
    };
  }
}
