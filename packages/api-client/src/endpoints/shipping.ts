import type {
  ShippingServiceabilityQuery,
  ShippingServiceabilityResponse,
} from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function checkShippingServiceability(
  config: ApiClientConfig,
  query: ShippingServiceabilityQuery
): Promise<ApiResponse<ShippingServiceabilityResponse>> {
  const params = new URLSearchParams({
    pincode: query.pincode,
    cartValueMinor: String(query.cartValueMinor ?? 0),
  });
  if (query.containsHallmarkedPiece) {
    params.set("containsHallmarkedPiece", query.containsHallmarkedPiece);
  }
  return apiRequest<ShippingServiceabilityResponse>(
    `/v1/shipping/serviceability?${params.toString()}`,
    config
  );
}
