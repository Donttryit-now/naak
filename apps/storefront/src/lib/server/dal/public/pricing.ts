import { createPricingQuote, getCurrentRates } from "@silver/api-client";
import type {
  CurrentMetalRateResponse,
  PricingQuoteRequest,
  PricingQuoteResponse,
} from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";

export async function fetchCurrentSilverRates(): Promise<CurrentMetalRateResponse> {
  const res = await getCurrentRates(
    createPublicApiConfig({ cache: "no-store" })
  );
  return res.data;
}

export async function fetchPricingQuote(
  body: PricingQuoteRequest
): Promise<PricingQuoteResponse> {
  const res = await createPricingQuote(
    createPublicApiConfig({ cache: "no-store" }),
    body
  );
  return res.data;
}
