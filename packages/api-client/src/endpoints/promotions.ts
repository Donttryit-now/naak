import type {
  ActivePromotionsResponse,
  CheckoutEligiblePromotionsResponse
} from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function getActivePromotions(
  config: ApiClientConfig
): Promise<ApiResponse<ActivePromotionsResponse>> {
  return apiRequest<ActivePromotionsResponse>("/v1/promotions/active", config);
}

export function getCheckoutAvailablePromotions(
  config: ApiClientConfig
): Promise<ApiResponse<CheckoutEligiblePromotionsResponse>> {
  return apiRequest<CheckoutEligiblePromotionsResponse>(
    "/v1/promotions/available",
    config
  );
}
