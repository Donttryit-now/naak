import { formatInrPaise, resolveMediaUrl } from "../../lib/config/api";
import { fetchAuthenticatedWishlist } from "../../lib/server/dal/private/wishlist";
import type { WishlistItemViewModel } from "./types";

export async function getInitialWishlistProducts(): Promise<
  WishlistItemViewModel[]
> {
  try {
    const wishlist = await fetchAuthenticatedWishlist({ limit: 50 });
    if (!wishlist) {
      return [];
    }
    return wishlist.items.map((entry) => ({
      id: entry.product.id,
      productId: entry.product.id,
      slug: entry.product.slug,
      name: entry.product.title,
      formattedPrice: formatInrPaise(entry.product.indicativePrice.amountMinor),
      imageSrc: resolveMediaUrl(
        entry.product.thumbnailR2Key,
        "/images/hero-silver.jpg"
      ),
      imageAlt: entry.product.title,
      href: `/products/${entry.product.slug}`,
      availability: entry.product.inStock ? "In Stock" : "Out of Stock",
    }));
  } catch {
    return [];
  }
}
