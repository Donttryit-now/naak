import type { Metadata } from "next";
import { WishlistSection } from "../../../features/wishlist";
import { getInitialWishlistProducts } from "../../../features/wishlist/server";

export const metadata: Metadata = {
  title: "Wishlist | Silver Jewellery",
  description: "Your saved 925 sterling silver jewellery pieces.",
};

export default async function WishlistPage() {
  const initialItems = await getInitialWishlistProducts();

  return <WishlistSection initialItems={initialItems} />;
}
