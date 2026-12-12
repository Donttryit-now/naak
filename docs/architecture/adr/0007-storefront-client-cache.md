# ADR 0007: Storefront Client Server-State Cache Discipline

- **Status:** Proposed
- **Date:** 2026-12-08
- **Audit Reference:** F20

## Context

`apps/storefront/src/lib/client/providers` lists a "server-state client" alongside analytics, theme, and toasts. Because the storefront uses Next.js Server Components (RSC), cache-tagged `dal/` reads, and Server Actions, maintaining a second client-side cache for cart, pricing, or stock risks displaying stale metal-rate prices that disagree with server-rendered product pages or checkout totals.

## Decision (Recommended)

**Omit a general client server-state cache on `apps/storefront`** (prefer RSC + Server Actions + `router.refresh()` / revalidation tags), OR strictly restrict any client query helper to ephemeral interactive lookups (such as pincode serviceability checks or live variant stock polling) that never cache authoritative cart or checkout prices.

`apps/pos` (client-heavy terminal workspace) retains a client server-state cache for interactive terminal operations, invalidated tightly against metal-rate snapshot changes.

## Consequences

- Prevents stale-price mismatches between cached client state and authoritative backend silver rates.
- Simplifies storefront client bundle size and provider hydration.
