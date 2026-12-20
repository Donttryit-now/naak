import type {
  CurrentMetalRateResponse,
  PricingQuoteRequest,
  PricingQuoteResponse,
} from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function getCurrentRates(
  config: ApiClientConfig
): Promise<ApiResponse<CurrentMetalRateResponse>> {
  return apiRequest<CurrentMetalRateResponse>("/v1/pricing/rates/current", config);
}

export function createPricingQuote(
  config: ApiClientConfig,
  body: PricingQuoteRequest
): Promise<ApiResponse<PricingQuoteResponse>> {
  return apiRequest<PricingQuoteResponse>("/v1/pricing/quote", config, {
    method: "POST",
    body,
  });
}
