import { fetchOperationsOverviewAuthorized } from "../../lib/server/dal/admin";
import type { AdminDashboardOverviewData } from "./types";

export async function fetchOperationsOverviewServer(): Promise<AdminDashboardOverviewData | null> {
  return fetchOperationsOverviewAuthorized();
}
