import type { ApiClientConfig } from "@silver/api-client";

const DEFAULT_LOCAL_API_URL = "http://127.0.0.1:8787";

export function getAdminApiBaseUrl(): string {
  const configured =
    process.env.API_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  return configured ? configured.replace(/\/+$/, "") : DEFAULT_LOCAL_API_URL;
}

export function createAdminApiConfig(
  overrides: Partial<ApiClientConfig> = {}
): ApiClientConfig {
  return {
    baseUrl: getAdminApiBaseUrl(),
    surface: "admin",
    channel: "online",
    cache: "no-store",
    ...overrides,
  };
}

export function formatInrPaise(amountMinor: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
    .format(amountMinor / 100)
    .replace(/\.00$/, "");
}

export function formatWeightMg(weightMg: number): string {
  return `${(weightMg / 1000).toFixed(2)} g`;
}
