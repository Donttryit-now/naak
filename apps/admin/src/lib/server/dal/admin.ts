import {
  attachAdminProductMedia,
  createAdminProduct,
  createAdminShipment,
  getCurrentRates,
  listAdminOrders,
  listAdminStores,
  listAuditLogs,
  listCategories,
  listProducts,
  lockIbjaSilverRate,
  requestMediaUploadUrl,
  upsertInventoryBalance,
  verifyAuditChain,
} from "@silver/api-client";
import type {
  AdminIbjaRateLockRequest,
  AttachProductMediaRequest,
  CreateAdminProductRequest,
  RequestMediaUploadUrl,
  SetInventoryBalanceRequest,
} from "@silver/api-contracts";
import type { AdminDashboardOverviewData } from "../../../features/dashboard/types";
import { adminServerFetch, createAdminApiConfig } from "../../config/api";
import { verifySession } from "../auth/session";

async function requireStaffToken(): Promise<string> {
  const session = await verifySession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session.accessToken;
}

export async function fetchOperationsOverviewAuthorized(): Promise<AdminDashboardOverviewData | null> {
  const accessToken = await requireStaffToken();
  try {
    const res = await adminServerFetch("/v1/admin/dashboard/overview", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "X-Surface": "admin",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return null;
    }
    return (await res.json()) as AdminDashboardOverviewData;
  } catch {
    return null;
  }
}

export async function fetchDashboardOverview() {
  const accessToken = await requireStaffToken();
  const cfg = createAdminApiConfig({ accessToken });
  const [rates, products, stores, audit] = await Promise.all([
    getCurrentRates(cfg).catch(() => null),
    listProducts(cfg, { limit: 50 }).catch(() => null),
    listAdminStores(cfg).catch(() => null),
    verifyAuditChain(cfg).catch(() => null),
  ]);
  return {
    rates: rates?.data ?? null,
    products: products?.data.items ?? [],
    stores: stores?.data.items ?? [],
    audit: audit?.data ?? null,
  };
}

export async function fetchAdminCatalogueData() {
  const accessToken = await requireStaffToken();
  const cfg = createAdminApiConfig({ accessToken });
  const [products, categories] = await Promise.all([
    listProducts(cfg, { limit: 50 }),
    listCategories(cfg),
  ]);
  return {
    products: products.data.items,
    categories: categories.data.items,
  };
}

export async function createProductAuthorized(body: CreateAdminProductRequest) {
  const accessToken = await requireStaffToken();
  return (await createAdminProduct(createAdminApiConfig({ accessToken }), body)).data;
}

export async function requestMediaUploadAuthorized(body: RequestMediaUploadUrl) {
  const accessToken = await requireStaffToken();
  return (await requestMediaUploadUrl(createAdminApiConfig({ accessToken }), body)).data;
}

export async function fetchCurrentMetalRatesAuthorized() {
  const accessToken = await requireStaffToken();
  return (await getCurrentRates(createAdminApiConfig({ accessToken }))).data;
}

export async function lockSilverRateAuthorized(body: AdminIbjaRateLockRequest) {
  const accessToken = await requireStaffToken();
  return (await lockIbjaSilverRate(createAdminApiConfig({ accessToken }), body)).data;
}

export async function setInventoryBalanceAuthorized(body: SetInventoryBalanceRequest) {
  const accessToken = await requireStaffToken();
  return (await upsertInventoryBalance(createAdminApiConfig({ accessToken }), body)).data;
}

export async function fetchAdminStoresAuthorized() {
  const accessToken = await requireStaffToken();
  return (await listAdminStores(createAdminApiConfig({ accessToken }))).data;
}

export async function fetchAuditLogsAuthorized(limit = 30) {
  const accessToken = await requireStaffToken();
  return (await listAuditLogs(createAdminApiConfig({ accessToken }), { limit })).data;
}

export async function verifyAuditChainAuthorized() {
  const accessToken = await requireStaffToken();
  return (await verifyAuditChain(createAdminApiConfig({ accessToken }))).data;
}

export async function fetchAdminOrdersAuthorized(limit = 30) {
  const accessToken = await requireStaffToken();
  return (await listAdminOrders(createAdminApiConfig({ accessToken }), { limit })).data;
}

export async function createShipmentAuthorized(orderId: string) {
  const accessToken = await requireStaffToken();
  return (await createAdminShipment(createAdminApiConfig({ accessToken }), { orderId })).data;
}

export async function attachProductMediaAuthorized(
  productId: string,
  body: AttachProductMediaRequest
) {
  const accessToken = await requireStaffToken();
  return (
    await attachAdminProductMedia(
      createAdminApiConfig({ accessToken }),
      productId,
      body
    )
  ).data;
}
