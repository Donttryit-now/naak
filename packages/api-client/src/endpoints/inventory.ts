import type { ProductAvailabilityResponse } from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function getProductAvailability(
  config: ApiClientConfig,
  productSlug: string
): Promise<ApiResponse<ProductAvailabilityResponse>> {
  const params = new URLSearchParams({ productSlug });
  return apiRequest<ProductAvailabilityResponse>(
    `/v1/inventory/availability?${params.toString()}`,
    config
  );
}
