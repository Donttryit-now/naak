import {
  DEFAULT_STOREFRONT_PINCODE,
  formatInrPaise,
} from "../../../lib/config/api";
import { fetchProductAvailability } from "../../../lib/server/dal/public/availability";
import { fetchPricingQuote } from "../../../lib/server/dal/public/pricing";
import type { ProductPriceAndAvailabilityViewModel } from "../types";

/**
 * Volatile price and availability lookup bound to the backend metal-rate validity window.
 * All monetary amounts and breakdowns are server-supplied; zero frontend pricing calculation.
 */
export async function getProductPriceAndAvailability(
  slug: string
): Promise<ProductPriceAndAvailabilityViewModel | null> {
  try {
    const availability = await fetchProductAvailability(slug);
    const primaryVariant = availability.variants[0];
    if (!primaryVariant) {
      return null;
    }

    const inStock = availability.variants.some((v) => v.inStock);
    const stockBand = primaryVariant.stockBand;
    const availabilityLabel =
      stockBand === "OUT_OF_STOCK"
        ? "Out of Stock"
        : stockBand === "LOW_STOCK"
          ? "Low Stock"
          : "In Stock";

    let breakdown: ProductPriceAndAvailabilityViewModel["breakdown"] = [
      {
        label: "Total (incl. GST)",
        formattedAmount: formatInrPaise(primaryVariant.indicativePrice.amountMinor),
      },
    ];
    let formattedPrice = formatInrPaise(primaryVariant.indicativePrice.amountMinor);

    try {
      const quote = await fetchPricingQuote({
        items: [{ variantId: primaryVariant.variantId, quantity: 1 }],
        pincode: DEFAULT_STOREFRONT_PINCODE,
        rateSnapshotId: availability.rateSnapshot.id,
      });
      const line = quote.lines[0];
      if (line) {
        formattedPrice = formatInrPaise(quote.grandTotal.amountMinor);
        breakdown = [
          {
            label: "Silver Value",
            formattedAmount: formatInrPaise(line.metalBase.amountMinor),
          },
          {
            label: "Making & Craftsmanship",
            formattedAmount: formatInrPaise(line.makingCharge.amountMinor),
          },
        ];
        if (line.stoneCharge.amountMinor > 0) {
          breakdown.push({
            label: "Stone Charge",
            formattedAmount: formatInrPaise(line.stoneCharge.amountMinor),
          });
        }
        const totalTax =
          quote.cgstTotal.amountMinor +
          quote.sgstTotal.amountMinor +
          quote.igstTotal.amountMinor;
        breakdown.push(
          {
            label: "GST (3%)",
            formattedAmount: formatInrPaise(totalTax),
          },
          {
            label: "Total",
            formattedAmount: formatInrPaise(quote.grandTotal.amountMinor),
          }
        );
      }
    } catch {
      // Keep indicative price from availability response if quote fails
    }

    return {
      formattedPrice,
      availabilityLabel,
      inStock,
      rateSnapshotLabel: `Live silver rate snapshot (${availability.rateSnapshot.id})`,
      breakdown,
    };
  } catch {
    return null;
  }
}
