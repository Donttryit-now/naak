# Frontend Threat Model Charter

This directory holds security threat models for the `silver-jewellery` frontend applications (`storefront`, `pos`, `admin`).

## Core Security Invariants

1. **Authorisation & Session Verification (ADR 0004):**
   - `proxy.ts` and `layout.tsx` perform optimistic UX redirects only.
   - Every `storefront/lib/server/dal/private/*`, every `pos/lib/server/dal/*`, every `admin/lib/server/dal/*`, and every Server Action MUST verify the session via `lib/server/auth` (`verifySession`).
2. **Actor Isolation (`packages/auth/session`):**
   - Claims strictly discriminate `customer`, `staff`, and `terminal` (staff + terminalId + storeId + shift).
   - Storefront accepts `customer` sessions only; POS requires `terminal`; Admin requires `staff`.
3. **Public/Private DAL Separation (Storefront):**
   - `dal/public/*` never accesses cookies, headers, or session helpers, preventing cross-customer cache poisoning on ISR routes.
4. **Price & Promotion Integrity:**
   - All metal values, making charges, discounts, GST, and order/bill totals are computed exclusively by `apps/api`. Client-submitted totals are rejected.
5. **Perimeter Separation:**
   - `admin` and `pos` are separate applications/deployments from the public `storefront`.
