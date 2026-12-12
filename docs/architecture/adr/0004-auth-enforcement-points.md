# ADR 0004: Authentication & Session Enforcement Points

- **Status:** Proposed
- **Date:** 2026-12-08
- **Audit Reference:** F16

## Context

Route annotations such as `(account)` ("session required") and POS `(terminal)` ("authenticated workspace") can mislead engineers into relying on `layout.tsx` or `proxy.ts` for security. In Next.js App Router, layouts do not re-run on client navigation between sibling routes, and Server Actions / route handlers bypass layouts completely.

## Decision (Recommended)

1. **`proxy.ts` and `layout.tsx` are optimistic UX redirects only:** They redirect unauthenticated visitors early to improve UX, and are **never** treated as security boundaries.
2. **Single `verifySession` authority per app:** Each app's `lib/server/auth` wraps `packages/auth/next` and exposes the canonical `verifySession` function checking actor claims (`customer | staff | terminal`).
3. **Mandatory enforcement at every private data & mutation boundary:**
   - Every function in `apps/storefront/src/lib/server/dal/private/*` MUST call `verifySession`.
   - Every function in `apps/pos/src/lib/server/dal/*` and `apps/admin/src/lib/server/dal/*` MUST call `verifySession` (plus terminal/store binding checks for POS).
   - Every Server Action (including `storefront/features/cart/actions`) and mutation handler MUST call `verifySession`.
4. **`packages/auth/permissions` is UI gating only:** Backend API (`apps/api`) enforces all authorisation rules.

## Consequences

- Protected data and mutations cannot be bypassed via direct Server Action invocations or client-side router transitions.
- `storefront/lib/server/dal/public/*` stays cleanly separated and never touches session APIs, preserving ISR.
