import { getActivePromotions } from "@silver/api-client";
import type { ActivePromotionsResponse } from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";

export async function fetchActivePromotions(): Promise<ActivePromotionsResponse> {
  const res = await getActivePromotions(
    createPublicApiConfig({ cache: "no-store" })
  );
  return res.data;
}
