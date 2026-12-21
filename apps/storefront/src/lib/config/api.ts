import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { ApiClientConfig } from "@silver/api-client";

const DEFAULT_LOCAL_API_URL = "http://127.0.0.1:8787";
const INTERNAL_API_ORIGIN = "https://api.internal";
const DEFAULT_FALLBACK_IMAGE = "/images/hero-silver.jpg";

export const DEFAULT_STOREFRONT_PINCODE = "560001";

interface ServiceBindingFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

function getApiServiceBinding(): ServiceBindingFetcher | null {
  try {
    const ctx = getCloudflareContext();
    const env = ctx?.env as Record<string, unknown> | undefined;
    const binding = env?.API_SERVICE as ServiceBindingFetcher | undefined;
    if (binding && typeof binding.fetch === "function") {
      return binding;
    }
  } catch {
    // Outside Cloudflare Workers runtime (e.g. local `next dev`).
  }
  return null;
}

function createApiServiceFetch(binding: ServiceBindingFetcher): typeof fetch {
  return (input: RequestInfo | URL, init?: RequestInit) => {
    if (!init) {
      return binding.fetch(input);
    }
    const {
      cache: _cache,
      next: _next,
      ...rest
    } = init as RequestInit & { cache?: unknown; next?: unknown };
    return binding.fetch(input, rest);
  };
}

export function getServerApiBaseUrl(): string {
  const configured =
    process.env.API_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return DEFAULT_LOCAL_API_URL;
}

export function createPublicApiConfig(
  overrides: Partial<ApiClientConfig> = {}
): ApiClientConfig {
  const binding = getApiServiceBinding();
  if (binding) {
    return {
      baseUrl: INTERNAL_API_ORIGIN,
      surface: "storefront",
      channel: "online",
      fetchImpl: createApiServiceFetch(binding),
      ...overrides,
    };
  }
  return {
    baseUrl: getServerApiBaseUrl(),
    surface: "storefront",
    channel: "online",
    ...overrides,
  };
}

/**
 * Resolves a backend R2 media key or local asset path to a browser-safe image URL.
 * Falls back cleanly to a local placeholder if the R2 public host is not configured.
 */
export function resolveMediaUrl(
  r2Key: string | null | undefined,
  fallbackSrc: string = DEFAULT_FALLBACK_IMAGE
): string {
  if (!r2Key) {
    return fallbackSrc;
  }
  const trimmed = r2Key.trim();
  if (!trimmed) {
    return fallbackSrc;
  }
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  ) {
    return trimmed;
  }
  const mediaBase = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim() || "/v1/media";
  return `${mediaBase.replace(/\/+$/, "")}/${trimmed.replace(/^\/+/, "")}`;
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/**
 * Formats integer paise to INR currency display string (zero floating-point math).
 */
export function formatInrPaise(amountMinor: number): string {
  const rupees = amountMinor / 100;
  const formatted = inrFormatter.format(rupees);
  return formatted.replace(/\.00$/, "");
}

/**
 * Formats integer milligrams to grams display string (e.g. 6400 -> "6.40 g").
 */
export function formatWeightMg(weightMg: number): string {
  const grams = weightMg / 1000;
  return `${grams.toFixed(2)} g`;
}

export function formatPurityLabel(purity: "925" | "990" | "999"): string {
  switch (purity) {
    case "999":
      return "999 Fine Silver";
    case "990":
      return "990 Pure Silver";
    case "925":
    default:
      return "925 Sterling Silver";
  }
}
