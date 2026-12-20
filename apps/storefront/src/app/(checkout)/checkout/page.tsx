import type { Metadata } from "next";
import { CheckoutSection } from "../../../features/checkout";

export const metadata: Metadata = {
  title: "Checkout | Silver Jewellery",
};

export default function CheckoutPage() {
  return <CheckoutSection />;
}
