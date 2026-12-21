import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../bindings";
import { AppError } from "../lib/errors";

const MAX_JSON_BODY_BYTES = 64 * 1024; // 64 KB hard payload cap on JSON routes
const MAX_MEDIA_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB hard payload cap on direct image upload

const ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";
const ALLOWED_HEADERS =
  "Content-Type, Authorization, X-Surface, X-Channel, X-Store-Id, X-Terminal-Id, X-Shift-Id, X-Request-Id, Idempotency-Key, X-Terminal-Fingerprint, X-Staff-Authorization, X-Guest-Cart-Token";
const EXPOSED_HEADERS = "X-Request-Id, X-Cache, Retry-After, X-Guest-Cart-Token";

const STRICT_API_CSP =
  "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const SCALAR_DOCS_CSP =
  "default-src 'self' https://cdn.jsdelivr.net https://fonts.googleapis.com https://fonts.gstatic.com; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com; img-src 'self' data: https:; connect-src 'self'; frame-ancestors 'none'";

function parseAllowedOrigins(raw: string | undefined): ReadonlySet<string> {
  if (!raw) {
    return new Set();
  }
  const origins = raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return new Set(origins);
}

export const securityHeadersMiddleware = createMiddleware<AppEnv>(
  async (c, next) => {
    const url = new URL(c.req.url);
    const isDocsRoute =
      c.env.DOCS_ENABLED === "true" &&
      (url.pathname === "/docs" || url.pathname === "/openapi.json");

    // Apply baseline bank-grade HTTP response headers upfront so error responses inherit them too.
    c.header(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload"
    );
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "no-referrer");
    c.header(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=()"
    );
    c.header(
      "Content-Security-Policy",
      isDocsRoute ? SCALAR_DOCS_CSP : STRICT_API_CSP
    );
    c.header("X-Robots-Tag", "noindex, nofollow, noarchive");
    c.header("Vary", "Origin");

    // Strict CORS allowlist enforcement
    const origin = c.req.header("origin")?.trim();
    if (origin) {
      const allowedOrigins = parseAllowedOrigins(c.env.CORS_ALLOWED_ORIGINS);
      if (!allowedOrigins.has(origin)) {
        throw new AppError(
          403,
          "ORIGIN_NOT_ALLOWED",
          "Request Origin is not permitted by CORS policy"
        );
      }

      c.header("Access-Control-Allow-Origin", origin);
      c.header("Access-Control-Allow-Credentials", "true");
      c.header("Access-Control-Allow-Methods", ALLOWED_METHODS);
      c.header("Access-Control-Allow-Headers", ALLOWED_HEADERS);
      c.header("Access-Control-Expose-Headers", EXPOSED_HEADERS);
      c.header("Access-Control-Max-Age", "600");

      if (c.req.method === "OPTIONS") {
        c.header("X-Request-Id", c.get("requestId"));
        return c.body(null, 204);
      }
    } else if (c.req.method === "OPTIONS") {
      c.header("X-Request-Id", c.get("requestId"));
      return c.body(null, 204);
    }

    // Enforce payload size cap (64 KB default, 5 MB on direct R2 image upload)
    if (
      c.req.method !== "GET" &&
      c.req.method !== "HEAD" &&
      c.req.method !== "OPTIONS"
    ) {
      const maxBodyBytes =
        url.pathname === "/v1/admin/media/upload"
          ? MAX_MEDIA_UPLOAD_BYTES
          : MAX_JSON_BODY_BYTES;
      const contentLengthHeader = c.req.header("content-length");
      if (contentLengthHeader) {
        const declaredBytes = Number.parseInt(contentLengthHeader, 10);
        if (!Number.isNaN(declaredBytes) && declaredBytes > maxBodyBytes) {
          throw new AppError(
            413,
            "PAYLOAD_TOO_LARGE",
            `Request payload exceeds ${String(maxBodyBytes)} byte limit`
          );
        }
      }

      // Inspect cloned stream with bounded byte counter so chunked transfers cannot bypass Content-Length
      if (c.req.raw.body) {
        const cloned = c.req.raw.clone();
        const reader = cloned.body?.getReader();
        if (reader) {
          let totalBytes = 0;
          try {
            while (true) {
              const chunk = await reader.read();
              if (chunk.done) {
                break;
              }
              totalBytes += chunk.value.byteLength;
              if (totalBytes > maxBodyBytes) {
                await reader.cancel();
                throw new AppError(
                  413,
                  "PAYLOAD_TOO_LARGE",
                  `Request payload exceeds ${String(maxBodyBytes)} byte limit`
                );
              }
            }
          } finally {
            reader.releaseLock();
          }
        }
      }
    }

    await next();
  }
);
