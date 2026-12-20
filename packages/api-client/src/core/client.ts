import type { WireApiError } from "@silver/api-contracts";

export interface ApiClientConfig {
  baseUrl: string;
  surface?: "storefront" | "pos" | "admin";
  channel?: "online" | "pos";
  accessToken?: string | null;
  guestCartToken?: string | null;
  idempotencyKey?: string;
  requestId?: string;
  fetchImpl?: typeof fetch;
  cache?:
    | "default"
    | "no-store"
    | "reload"
    | "no-cache"
    | "force-cache"
    | "only-if-cached";
  next?: { revalidate?: number | false; tags?: string[] };
}

export interface ApiResponse<T> {
  data: T;
  status: number;
  headers: Headers;
  guestCartToken: string | null;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly issues?: Array<{ path: string; message: string }>;

  constructor(args: {
    status: number;
    code: string;
    message: string;
    requestId?: string;
    issues?: Array<{ path: string; message: string }>;
  }) {
    super(args.message);
    this.name = "ApiClientError";
    this.status = args.status;
    this.code = args.code;
    this.requestId = args.requestId;
    this.issues = args.issues;
  }
}

export async function apiRequest<T>(
  path: string,
  config: ApiClientConfig,
  init: Omit<RequestInit, "headers" | "body"> & {
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): Promise<ApiResponse<T>> {
  const fetchFn = config.fetchImpl ?? fetch;
  const url = `${config.baseUrl.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;

  const headers = new Headers(init.headers);
  headers.set("X-Surface", config.surface ?? "storefront");
  headers.set("X-Channel", config.channel ?? "online");

  if (init.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (config.accessToken) {
    headers.set("Authorization", `Bearer ${config.accessToken}`);
  }
  if (config.guestCartToken) {
    headers.set("X-Guest-Cart-Token", config.guestCartToken);
  }
  if (config.idempotencyKey) {
    headers.set("Idempotency-Key", config.idempotencyKey);
  }
  if (config.requestId) {
    headers.set("X-Request-Id", config.requestId);
  }

  const requestInit: RequestInit & {
    cache?: ApiClientConfig["cache"];
    next?: { revalidate?: number | false; tags?: string[] };
  } = {
    ...init,
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  };
  if (config.cache) {
    requestInit.cache = config.cache;
  }
  if (config.next) {
    requestInit.next = config.next;
  }

  const response = await fetchFn(url, requestInit);
  const guestCartToken = response.headers.get("X-Guest-Cart-Token");

  if (!response.ok) {
    let parsed: Partial<WireApiError> | null = null;
    try {
      parsed = (await response.json()) as Partial<WireApiError>;
    } catch {
      parsed = null;
    }

    const err = parsed?.error;
    throw new ApiClientError({
      status: response.status,
      code: err?.code ?? "INTERNAL_ERROR",
      message: err?.message ?? `Request failed with status ${response.status}`,
      requestId: err?.requestId ?? response.headers.get("X-Request-Id") ?? undefined,
      issues: err?.issues,
    });
  }

  const data = (await response.json()) as T;
  return {
    data,
    status: response.status,
    headers: response.headers,
    guestCartToken,
  };
}
