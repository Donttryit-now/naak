import { OrderDetailManager } from "../../../../features/orders";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  return <OrderDetailManager orderId={orderId} />;
}
