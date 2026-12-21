import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { ApiClientConfig } from "@silver/api-client";

const DEFAULT_LOCAL_API_URL = "http://127.0.0.1:8787";
const INTERNAL_API_ORIGIN = "https://api.internal";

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

export function getAdminApiBaseUrl(): string {
  const configured =
    process.env.API_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  return configured ? configured.replace(/\/+$/, "") : DEFAULT_LOCAL_API_URL;
}

export async function adminServerFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const binding = getApiServiceBinding();
  if (binding) {
    const {
      cache: _cache,
      next: _next,
      ...rest
    } = init as RequestInit & { cache?: unknown; next?: unknown };
    return binding.fetch(`${INTERNAL_API_ORIGIN}${normalizedPath}`, rest);
  }
  return fetch(`${getAdminApiBaseUrl()}${normalizedPath}`, {
    cache: "no-store",
    ...init,
  });
}

export function createAdminApiConfig(
  overrides: Partial<ApiClientConfig> = {}
): ApiClientConfig {
  const binding = getApiServiceBinding();
  if (binding) {
    return {
      baseUrl: INTERNAL_API_ORIGIN,
      surface: "admin",
      channel: "online",
      cache: "no-store",
      fetchImpl: createApiServiceFetch(binding),
      ...overrides,
    };
  }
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
