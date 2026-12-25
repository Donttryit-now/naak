import type {
  AdminIbjaRateLockRequest,
  AdminIbjaRateLockResponse,
  AdminProductMutationResponse,
  AttachProductMediaRequest,
  AuditChainVerifyResponse,
  AuditLogPageResponse,
  AuditLogQuery,
  CreateAdminProductRequest,
  CreateShipmentRequest,
  InventoryBalanceDto,
  MediaUploadUrlResponse,
  OrderListQuery,
  OrderPageResponse,
  RequestMediaUploadUrl,
  SetInventoryBalanceRequest,
  ShipmentDto,
  StaffAuthSessionResponse,
  StaffLoginRequest,
  StaffProfile,
  StoreListResponse,
  UpdateAdminProductRequest,
} from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function staffLogin(
  config: ApiClientConfig,
  body: StaffLoginRequest
): Promise<ApiResponse<StaffAuthSessionResponse>> {
  return apiRequest<StaffAuthSessionResponse>("/v1/auth/staff/login", config, {
    method: "POST",
    body,
  });
}

export function staffRefresh(
  config: ApiClientConfig,
  refreshToken?: string
): Promise<ApiResponse<StaffAuthSessionResponse>> {
  return apiRequest<StaffAuthSessionResponse>("/v1/auth/staff/refresh", config, {
    method: "POST",
    body: refreshToken ? { refreshToken } : {},
  });
}

export function staffLogout(
  config: ApiClientConfig
): Promise<ApiResponse<{ loggedOut: true }>> {
  return apiRequest<{ loggedOut: true }>("/v1/auth/staff/logout", config, {
    method: "POST",
  });
}

export function getStaffMe(
  config: ApiClientConfig
): Promise<ApiResponse<StaffProfile>> {
  return apiRequest<StaffProfile>("/v1/auth/staff/me", config);
}

export function requestMediaUploadUrl(
  config: ApiClientConfig,
  body: RequestMediaUploadUrl
): Promise<ApiResponse<MediaUploadUrlResponse>> {
  return apiRequest<MediaUploadUrlResponse>("/v1/media/upload-url", config, {
    method: "POST",
    body,
  });
}

export function createAdminProduct(
  config: ApiClientConfig,
  body: CreateAdminProductRequest
): Promise<ApiResponse<AdminProductMutationResponse>> {
  return apiRequest<AdminProductMutationResponse>(
    "/v1/admin/catalogue/products",
    config,
    {
      method: "POST",
      body,
    }
  );
}

export function updateAdminProduct(
  config: ApiClientConfig,
  productId: string,
  body: UpdateAdminProductRequest
): Promise<ApiResponse<AdminProductMutationResponse>> {
  return apiRequest<AdminProductMutationResponse>(
    `/v1/admin/catalogue/products/${encodeURIComponent(productId)}`,
    config,
    {
      method: "PATCH",
      body,
    }
  );
}

export function attachAdminProductMedia(
  config: ApiClientConfig,
  productId: string,
  body: AttachProductMediaRequest
): Promise<ApiResponse<AdminProductMutationResponse>> {
  return apiRequest<AdminProductMutationResponse>(
    `/v1/admin/catalogue/products/${encodeURIComponent(productId)}/media`,
    config,
    {
      method: "POST",
      body,
    }
  );
}

export function lockIbjaSilverRate(
  config: ApiClientConfig,
  body: AdminIbjaRateLockRequest
): Promise<ApiResponse<AdminIbjaRateLockResponse>> {
  return apiRequest<AdminIbjaRateLockResponse>(
    "/v1/admin/pricing/rates/ibja-lock",
    config,
    {
      method: "POST",
      body,
    }
  );
}

export function upsertInventoryBalance(
  config: ApiClientConfig,
  body: SetInventoryBalanceRequest
): Promise<ApiResponse<InventoryBalanceDto>> {
  return apiRequest<InventoryBalanceDto>(
    "/v1/admin/inventory/balances",
    config,
    {
      method: "POST",
      body,
    }
  );
}

export function listAdminStores(
  config: ApiClientConfig
): Promise<ApiResponse<StoreListResponse>> {
  return apiRequest<StoreListResponse>("/v1/admin/stores", config);
}

export function listAuditLogs(
  config: ApiClientConfig,
  query: Partial<AuditLogQuery> = {}
): Promise<ApiResponse<AuditLogPageResponse>> {
  const params = new URLSearchParams();
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.entityType) params.set("entityType", query.entityType);
  if (query.entityId) params.set("entityId", query.entityId);
  if (query.action) params.set("action", query.action);
  if (query.actorType) params.set("actorType", query.actorType);
  const qs = params.toString();
  return apiRequest<AuditLogPageResponse>(
    `/v1/admin/audit/logs${qs ? `?${qs}` : ""}`,
    config
  );
}

export function verifyAuditChain(
  config: ApiClientConfig
): Promise<ApiResponse<AuditChainVerifyResponse>> {
  return apiRequest<AuditChainVerifyResponse>("/v1/admin/audit/verify", config);
}

export function listAdminOrders(
  config: ApiClientConfig,
  query: Partial<OrderListQuery> = {}
): Promise<ApiResponse<OrderPageResponse>> {
  const params = new URLSearchParams();
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.cursor) params.set("cursor", query.cursor);
  const qs = params.toString();
  return apiRequest<OrderPageResponse>(
    `/v1/admin/orders${qs ? `?${qs}` : ""}`,
    config
  );
}

export function createAdminShipment(
  config: ApiClientConfig,
  body: CreateShipmentRequest
): Promise<ApiResponse<ShipmentDto>> {
  return apiRequest<ShipmentDto>("/v1/shipping/shipments", config, {
    method: "POST",
    body,
  });
}
