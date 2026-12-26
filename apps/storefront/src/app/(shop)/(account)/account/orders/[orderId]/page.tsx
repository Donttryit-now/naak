import type { Metadata } from "next";
import { OrderDetailSection } from "@/features/orders";

export const metadata: Metadata = {
  title: "Order Details | Shri Gaajanmaa Silver",
};

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  return <OrderDetailSection orderId={orderId} />;
}
