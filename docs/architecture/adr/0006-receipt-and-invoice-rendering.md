# ADR 0006: Receipt & GST Invoice Rendering Ownership

- **Status:** Proposed
- **Date:** 2026-12-08
- **Audit Reference:** Missing Architectural Boundaries

## Context

`apps/pos/src/lib/devices/printer` integrates with physical receipt printers, while `storefront/features/orders` and `admin/features/orders` also display order summaries and tax invoices. In jewellery retail, GST tax invoices must match statutory formats, hallmark/purity disclosures, and exact backend-calculated rounding.

## Decision (Recommended)

Treat `apps/api` as the **single source of truth for statutory GST invoice documents** (PDF / structured print payload):
1. `storefront` and `admin` download/view backend-generated GST invoices rather than reconstructing tax breakdowns on the client.
2. `apps/pos/src/lib/devices/printer` formats thermal ESC/POS print commands from a structured receipt payload returned by `api-contracts/orders` (or backend-rendered print blocks), owned inside `apps/pos/src/features/orders` / `billing`.

## Consequences

- Eliminates statutory tax/rounding discrepancies across web, PDF, and thermal receipts.
- Keeps tax-invoice templates out of shared frontend UI packages.
