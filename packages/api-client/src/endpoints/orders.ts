import type {
  OrderDetailResponse,
  OrderListQuery,
  OrderPageResponse,
} from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function listOrders(
  config: ApiClientConfig,
  query: Partial<OrderListQuery> = {}
): Promise<ApiResponse<OrderPageResponse>> {
  const params = new URLSearchParams();
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.cursor) params.set("cursor", query.cursor);
  const qs = params.toString();
  return apiRequest<OrderPageResponse>(`/v1/orders${qs ? `?${qs}` : ""}`, config);
}

export function getOrderDetail(
  config: ApiClientConfig,
  orderId: string
): Promise<ApiResponse<OrderDetailResponse>> {
  return apiRequest<OrderDetailResponse>(
    `/v1/orders/${encodeURIComponent(orderId)}`,
    config
  );
}
