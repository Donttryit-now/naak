import { OperationsOverview } from "../../features/dashboard";
import { fetchOperationsOverviewServer } from "../../features/dashboard/server";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const initialData = await fetchOperationsOverviewServer();
  return <OperationsOverview initialData={initialData} />;
}
