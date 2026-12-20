import type { Metadata } from "next";
import { AccountDashboardSection } from "../../../../features/account";

export const metadata: Metadata = {
  title: "My Account | Silver Jewellery",
};

export default function AccountPage() {
  return <AccountDashboardSection />;
}
