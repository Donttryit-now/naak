import type { Metadata } from "next";
import { OrderConfirmationSection } from "../../../../features/checkout";

export const metadata: Metadata = {
  title: "Order Confirmation | Silver Jewellery",
};

export default async function CheckoutConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<{ sessionId?: string }>;
}) {
  const { sessionId } = await searchParams;
  return <OrderConfirmationSection sessionId={sessionId ?? ""} />;
}
