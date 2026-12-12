# ADR 0005: Storefront In-Store Availability & Click-and-Collect Scope

- **Status:** Proposed
- **Date:** 2026-12-08
- **Audit Reference:** Missing Architectural Boundaries

## Context

The business context requires online and offline inventory coordination, and `packages/domain/src/availability` models per-channel and per-store stock status. However, `apps/storefront/src/features/` currently includes `product-detail` and `delivery`, with no dedicated store-locator, in-store availability lookup, or click-and-collect reservation flow.

## Decision (To Ratify)

Keep speculative storefront store-locator / click-and-collect folders **out** of `apps/storefront` until product scope is confirmed:
- **Option A (In-Store Visibility Only):** Expose per-store stock status inside `product-detail` using `domain/availability` and `commerce-ui/stock-status`, with no pickup checkout flow.
- **Option B (Click-and-Collect / Store Reserve):** Add `apps/storefront/src/features/store-availability/` and a store-locator route under `(shop)/` when pickup checkout is approved in `apps/api`.

## Consequences

- Prevents empty speculative folders in `apps/storefront`.
- Ensures `domain/availability` and `api-contracts/inventory` already support per-store queries when either option is activated.
