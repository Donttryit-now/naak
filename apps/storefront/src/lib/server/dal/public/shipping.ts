import { checkShippingServiceability } from "@silver/api-client";
import type {
  ShippingServiceabilityQuery,
  ShippingServiceabilityResponse,
} from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";

export async function fetchPincodeServiceability(
  query: ShippingServiceabilityQuery
): Promise<ShippingServiceabilityResponse> {
  const res = await checkShippingServiceability(
    createPublicApiConfig({ cache: "no-store" }),
    query
  );
  return res.data;
}
