# ADR 0003: Contract Ownership & Wire-to-Domain Direction

- **Status:** Proposed
- **Date:** 2026-12-08
- **Audit Reference:** F6

## Context

Shared vocabularies (`channel`, `purity`, `weight`, `availability`, `price-breakdown`) appear in both `packages/api-contracts` and `packages/domain`. Without an explicit dependency direction and mapping home, each app and feature slice will invent its own wire-to-domain conversion, causing drift across `storefront`, `pos`, `admin`, and future mobile apps. It must also be decided whether `api-contracts` is hand-written or generated from `apps/api`.

## Decision (Recommended)

1. **`packages/api-contracts` is a pure leaf package:** It owns wire DTOs, IDs, enums, and request-context schemas (`common/`), and imports nothing internal.
2. **`packages/domain` imports `api-contracts` types only:** `domain` remains pure TypeScript (zero React/Next/DOM) and adds value-object behaviour and validation.
3. **Wire-to-domain mapping lives in `domain`:** Each value-object folder in `packages/domain/src/<concept>/` owns a `from-wire.ts` mapper.
4. **Mapping executes at the DAL boundary:** `packages/api-client` returns raw wire types; each app's `lib/server/dal` converts wire payloads to domain objects before returning them to feature queries/view-models.
5. **Contract authoring (Open Choice to Ratify):** Choose between generating schemas/types from `apps/api`'s OpenAPI spec into `packages/api-contracts` (recommended once `apps/api` exists) or hand-writing them jointly with backend owners.

## Consequences

- One canonical wire-to-domain conversion shared by all three frontend apps and future mobile clients.
- Breaking wire changes surface as TypeScript errors inside `packages/domain` first, protecting UI layers.
