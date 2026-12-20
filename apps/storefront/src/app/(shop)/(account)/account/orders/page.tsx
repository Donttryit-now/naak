import type { Metadata } from "next";
import { OrdersHistorySection } from "../../../../../features/orders";

export const metadata: Metadata = {
  title: "My Orders | Silver Jewellery",
};

export default function AccountOrdersPage() {
  return <OrdersHistorySection />;
}
