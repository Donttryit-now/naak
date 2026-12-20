import { getProductAvailability } from "@silver/api-client";
import type { ProductAvailabilityResponse } from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";

export async function fetchProductAvailability(
  productSlug: string
): Promise<ProductAvailabilityResponse> {
  const res = await getProductAvailability(
    createPublicApiConfig({ cache: "no-store" }),
    productSlug
  );
  return res.data;
}
