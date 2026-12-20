import type { Metadata } from "next";
import { CartSection } from "../../../features/cart";
import { getInitialCartData } from "../../../features/cart/server";

export const metadata: Metadata = {
  title: "Shopping Cart | Silver Jewellery",
  description: "Review your 925 sterling silver jewellery shopping bag.",
};

export default async function CartPage() {
  const initialCart = await getInitialCartData();

  return <CartSection initialCart={initialCart} />;
}
