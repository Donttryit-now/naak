# ADR 0002: POS Connectivity & Offline Posture

- **Status:** Proposed
- **Date:** 2026-12-08
- **Audit Reference:** F2

## Context

`apps/pos/src/features/billing` declares server-supplied totals and `packages/domain/src/price-breakdown` explicitly forbids a frontend calculation engine. Simultaneously, an earlier draft included a pending-action queue placeholder in `apps/pos/src/lib/client`. True offline billing in silver jewellery retail requires either local pricing calculation (silver rate, weight, making charges, GST, promotions) or queuing unpriced drafts — creating a direct architectural contradiction.

## Decision (Recommended)

Adopt an **online-required billing, read-only offline lookup** posture:
1. Billing, payments, and stock-deducting mutations require backend connectivity so the backend remains the single authority for metal rates, pricing, GST, and inventory locks.
2. When connectivity drops, the POS terminal shell (`components/`) displays an explicit offline state and disables billing/payment actions while allowing read-only inspection of already loaded state.
3. No offline pending-action queue or local pricing engine exists in `apps/pos` or `packages/domain`.

## Alternatives Considered

- **Offline-tolerant queued billing:** Would require a dedicated `apps/pos/src/lib/offline-queue/` subsystem (persistence, replay, conflict resolution) and an explicit decision on local vs deferred pricing.

## Consequences

- Preserves zero pricing logic on the frontend and eliminates stale-metal-rate billing errors.
- If business requirements later mandate offline billing, a new ADR must supersede this record before any queue or local pricing logic is added.
