# ADR 0001: POS Frontend Framework

- **Status:** Proposed
- **Date:** 2026-12-08
- **Audit Reference:** F1

## Context

`apps/pos` uses Next.js App Router conventions under `src/app/` (`layout.tsx`, route groups `(session)` and `(terminal)`, `error.tsx`, `not-found.tsx`, `instrumentation.ts`), yet `proxy.ts` was annotated "if Next.js" and `lib/server/` was missing. POS has no SEO requirements, serves only authenticated staff on bound terminals, and relies heavily on client-side device integrations and keyboard shortcuts.

## Decision (Recommended)

Standardise `apps/pos` on **Next.js (App Router)** with a client-heavy `(terminal)` workspace:
1. Reuse `packages/auth/next` and `apps/pos/src/lib/server/auth` so staff + terminal sessions stay in `httpOnly` cookies rather than browser-readable storage.
2. Provide `apps/pos/src/lib/server/dal` for authenticated server reads/mutations with the same toolchain (`eslint-config`, `typescript-config`) as `storefront` and `admin`.
3. Keep interactive billing, shortcuts, and device adapters in client components inside `(terminal)/layout.tsx`.

## Alternatives Considered

- **Standalone SPA (Vite + React Router):** Eliminates server components for POS, but requires building a separate BFF/token-proxy pattern for `httpOnly` terminal sessions and maintaining two router conventions in the monorepo.

## Consequences

- `apps/pos/src/lib/server/{auth,dal}` and `proxy.ts` follow the same authoritative security model as `storefront` and `admin` (see ADR 0004).
- All `features/`, `lib/devices/`, and `packages/` remain portable if a future ADR ever moves POS to a desktop wrapper or SPA.
