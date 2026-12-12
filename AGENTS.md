# Silver Jewellery Retail — Architecture & Engineering Constitution (`AGENTS.md`)

> **Binding Status:** This file is the root architectural constitution for the `silver-jewellery` monorepo. Every AI agent and engineer MUST read and obey this file, `docs/architecture/module-boundaries.md`, and `docs/architecture/glossary.md` before creating, moving, renaming, or editing any file or folder.

---

## 1. Phase Gate — Zero Pages / No Website Until Explicitly Authorised

1. **Do NOT build a website, UI, or routes proactively.** Never create `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `global-error.tsx`, `not-found.tsx`, `sitemap.ts`, `robots.ts`, `proxy.ts`, `instrumentation*.ts`, components, or `package.json` files unless the user explicitly orders that exact file, route, or feature in the current request.
2. **Never scaffold sample pages, demo apps, or unrequested boilerplate.** When asked to scaffold or verify structure only, create directories or documentation only.
3. **`.gitkeep` discipline:** Empty leaf folders carry a 0-byte `.gitkeep` structural marker. Remove `.gitkeep` from a folder **only** when an authorised file is placed inside that exact folder.

---

## 2. Mistake, Typo & Ambiguity Guardrails ("Pause, Never Improvise")

If any user prompt contains a typo, wrong path, ambiguous instruction, or conflict with these rules, **STOP immediately — do NOT create stray files, duplicate folders, or silent workarounds.**

1. **Typos & Non-Canonical Names:** If a request uses `catalog` (instead of `catalogue`), `jewelry` (instead of `jewellery`), `delivery` inside `api-contracts` (instead of `shipping`), or references a path that does not match the locked tree:
   - Do **not** create a new parallel file or folder under the misspelled name.
   - Report the exact mismatch, cite the canonical path from the tree/glossary, and wait for user confirmation.
2. **Rule or Boundary Conflicts:** If a request asks to import across apps, put pricing math in `domain`, read session in `dal/public`, put device fakes in `packages/testing`, or bypass `verifySession`:
   - **Stop.** Do not write the file.
   - Cite the violated rule section and propose the compliant placement inside the existing architecture.
3. **Unratified ADR Dependencies:** ADRs `0001`–`0007` under `docs/architecture/adr/` start as `Status: Proposed`. If an implementation task depends on an undecided ADR (e.g., POS framework, POS offline billing, contract ownership, storefront in-store availability, receipt rendering, storefront client cache), pause and ask the user to confirm or ratify the ADR first rather than guessing.
4. **No Catch-All / Duplicate Files:** Never create `utils2`, `helpers`, `shared`, `common`, `misc`, `temp`, `*-v2`, or `*-new` files or folders. Edit the canonical module in place.

---

## 3. Locked Monorepo Topology ("Adding a Feature Never Changes the Architecture")

1. **Locked Top-Level Structure:** `apps/`, `packages/`, `tests/`, `docs/`, `infra/`, and `.github/` are **fixed**.
2. **Locked App & Package Set:**
   - Frontend apps: `apps/storefront`, `apps/pos`, `apps/admin`.
   - Backend app: `apps/api` (out of frontend scope; **no frontend app or package may ever import from `apps/api`**).
   - Packages: `api-contracts`, `domain`, `api-client`, `auth`, `design-tokens`, `ui`, `commerce-ui`, `observability`, `analytics`, `testing`, `eslint-config`, `typescript-config`.
3. **No Structural Expansion Without an ADR:**
   - Do **not** create a new app, new package, new top-level folder, micro-frontend, or a shared `packages/features/` package without an accepted ADR in `docs/architecture/adr/`.
   - Adding a feature means placing it inside the matching `apps/<app>/src/features/<feature>/` slice (and, if a new route is explicitly requested, its route under `apps/<app>/src/app/`). It **never** reshapes `packages/`, top-level directories, or cross-app boundaries.

---

## 4. Channel, Application & Layout Separation

1. **Three Isolated Frontend Applications:**
   - `apps/storefront` — Online sales channel: SEO, SSR/ISR, public catalogue, customer sessions.
   - `apps/pos` — Physical showroom sales channel: touch-optimised UI, terminal/store binding, shift lifecycle, hardware devices.
   - `apps/admin` — Back-office operations: staff sessions, catalogue/pricing/hallmark authoring, store & terminal provisioning, dense data grids.
   - Apps **never** import from each other.
2. **Same-Named Features Stay Independent:**
   - `payments`, `catalogue`, `orders`, `returns`, `customers`, and `inventory` intentionally exist across multiple apps with distinct channel responsibilities.
   - **Never** merge them into a shared feature module. Share only pure domain models (`domain`), wire contracts (`api-contracts`), transport (`api-client`), and props-only UI (`commerce-ui`).
3. **`src/app/` Is Routing Only:**
   - Route files compose `features/*` and `components/*`. Zero business logic, zero direct `api-client` calls, and zero mapping logic live in `src/app/`.
4. **Storefront Chrome & Route-Group Invariant:**
   - `(content)` and `(account)` MUST remain nested inside `(shop)` so the shop header/footer chrome mounts once and does not remount on navigation.
   - `(checkout)` and `(auth)` MUST remain outside `(shop)` for minimal chrome.
   - Storefront `(account)/layout.tsx` holds only optimistic redirect and account navigation — never security enforcement.
5. **Error Boundary Invariant:**
   - Root `error.tsx` and `global-error.tsx` are required in all three apps (`storefront`, `pos`, `admin`).
   - Segment `error.tsx` boundaries are mandatory beneath group layouts so failures preserve chrome/shell:
     - Storefront: `(shop)/error.tsx`, `(shop)/(account)/account/error.tsx`, `(checkout)/checkout/error.tsx`.
     - POS: `(terminal)/error.tsx` and `(terminal)/billing/error.tsx`. Device, metal-rate, and bill-draft providers MUST live in `(terminal)/layout.tsx` **above** `(terminal)/error.tsx` so an error reset never loses an active bill.
     - Admin: `(console)/error.tsx`.
6. **Hardware Quarantine (POS Only):**
   - Device integrations (`scanner`, `scale`, `printer`, `card-terminal`) live **exclusively** in `apps/pos/src/lib/devices/<device>/{port.ts, adapter.ts, simulator.ts}`.
   - Never leak device code into `features/*` or `packages/*`, and **never** put POS device simulators inside `packages/testing/` (packages cannot import app-local ports).
7. **Admin Dense UI Quarantine:**
   - Dense back-office UI composites (`data-grid/`: data tables, filter bars, bulk actions) live in `apps/admin/src/components/data-grid/` and app chrome in `apps/admin/src/components/shell/`.
   - Never pollute `packages/ui` with admin-only table/bulk-action widgets unless a second app genuinely consumes them.

---

## 5. Package Dependency Matrix & Boundaries

Dependencies flow **strictly downward** (`docs/architecture/module-boundaries.md` defines the exact matrix enforced by `packages/eslint-config`):

1. **`packages/api-contracts` (Leaf):** Wire types, IDs, enums, and schemas mirroring backend resources (`common` carries `channel`, `surface`, `storeId`, `terminalId`, pagination, errors). Imports **nothing** internal.
2. **`packages/domain`:** Pure TypeScript only (**zero React, Next.js, or DOM** — mobile-safe). May import `api-contracts` **type-only**. Every value-object folder owns its `from-wire.ts` mapper and co-located `*.test.ts`.
3. **`packages/api-client`:** Zero React/Next. Imports `api-contracts`. Returns raw **wire types** (never domain objects). Owns `core/` (fetch wrapper, error normalisation, retry, idempotency keys, request context) and `endpoints/`.
4. **`packages/auth`:** Imports `domain`. Root export exposes framework-free `session/` (actor-discriminated: `customer | staff | terminal`) and `permissions/` (role-to-permission **UI gating only**). Next.js adapter lives under `next/` and is exposed **only** via the `/next` subpath export so non-Next/mobile consumers never pull Next.js.
5. **`packages/design-tokens`:** Platform-neutral token source plus generated web outputs.
6. **`packages/ui`:** Domain-agnostic UI primitives and generic hooks (`design-tokens` only). Zero jewellery/commerce concepts.
7. **`packages/commerce-ui`:** Presentational-only display components (`ui`, `domain`, `design-tokens` only). **Zero data fetching**; **never** imports `api-contracts` or `api-client`.
   - `money/`, `weight/`, and `purity/` are separate folders mirroring `domain`.
   - `product-card/` MUST remain channel-neutral using action slots (no `isWishlisted`, `onAddToBill`, or store-specific props).
   - `status-badge/` renders `domain/order-lifecycle/`.
8. **`packages/analytics`:** Imports `domain`; every event MUST be tagged with both `channel` and `surface`.
9. **`packages/observability`:** App telemetry/error integration (`instrumentation.ts` and `instrumentation-client.ts`).
10. **`packages/testing`:** Imports `api-contracts` and `domain` only (`factories/`, `mocks/`, `render/`). **Never** imports from `apps/*`.

---

## 6. Feature Slice, Server/Client Split & Security Rules

1. **Dual Feature Entry Points (Mandatory):**
   - `index.ts` — **client-safe** public API (components, client hooks, view-model types, client schemas).
   - `server.ts` — **server-only** public API (queries, Server Actions). Lint enforces that `server.ts` and `lib/server/**` are imported **only** from server files.
   - Cross-feature imports MUST go through `index.ts` or `server.ts` (zero deep imports), MUST be **acyclic**, and orchestrators (`checkout`, `billing`) depend **downward only**.
   - Storefront `catalogue` owns listing filter/sort parameter schemas; `search` consumes them.
2. **Per-App Slice Templates:**
   - **Storefront:** `components/`, `hooks/`, `queries/`, `schemas/`, `types.ts`, `index.ts`, `server.ts` (`cart` adds `actions/` and `state/`).
   - **POS & Admin (mutation-heavy):** same slice structure plus `mutations/` for write operations.
3. **Storefront Public vs Private DAL (`lib/server/dal/`):**
   - `dal/public/` — session-free, cookie-free, cache-tagged reads (`catalogue`, `products`, `pricing`, `availability`, `promotions`, `content`). **Forbidden** from importing `lib/server/auth` or cookies/headers so ISR stays intact.
   - `dal/private/` — per-customer reads/writes (`customer`, `cart`, `wishlist`, `checkout`, `orders`, `returns`).
   - All DAL boundaries invoke `domain/*/from-wire.ts` so feature view-models consume domain objects, never raw wire payloads.
4. **Auth Security Boundary (Non-Negotiable):**
   - `proxy.ts` and route `layout.tsx` perform **optimistic UX redirects only**. They are NOT security boundaries (layouts do not re-run across child navigations and do not run for Server Actions).
   - `lib/server/auth` exposes the single authoritative `verifySession` helper.
   - **Every** function in storefront `dal/private/*`, **every** POS/admin `lib/server/dal/*` function, and **every** Server Action (including `cart/actions`) MUST call `verifySession` directly.
5. **Storefront SEO Quarantine:**
   - All metadata builders, JSON-LD structured data (`structured-data/`), canonical/filter indexing rules (`canonical.ts`), and `sitemap-sources.ts` live in `apps/storefront/src/lib/seo/`. Never scatter SEO logic across features or `lib/utils/`.
6. **Storefront Client Cache Discipline (ADR 0007):**
   - Do not mirror RSC-fetched cart, price, or stock in a duplicate client cache that can disagree with server-rendered metal-rate prices.

---

## 7. Silver Jewellery Product & Domain Invariants

1. **No Frontend Pricing Engine:**
   - Metal value, making charges, discounts, GST, and order/bill totals are **always calculated by the backend**.
   - `domain/price-breakdown/` models line-item types and display order only — zero calculation logic.
   - POS `features/billing/` manages draft lines/discounts UI state and rate-snapshot references, using **server-supplied totals**.
2. **Volatile Price & Availability Seam:**
   - `storefront/features/product-detail/queries/` MUST separate `product-content.ts` (static catalogue content, revalidated on catalogue change) from `price-and-availability.ts` (volatile, bound to `metal-rate` validity window).
3. **Tagged Piece vs SKU/Variant:**
   - `domain/sku/` and `domain/variant/` model design/option combinations.
   - `domain/piece/` models individual tagged jewellery items (tag parsing/validation and piece-to-SKU reference) for POS tag lookup, billing, and returns.
4. **Weight Kinds:**
   - `domain/weight/` models units, precision, comparisons, and explicit weight kinds: `gross | net | less` (stones/attachments deduction).
5. **Sales Channel vs Client Surface:**
   - `domain/channel/` models **sales channels only**: `online | pos`. Never put `admin` or `mobile` in `channel`.
   - `domain/surface/` models **client applications + capabilities**: `storefront | pos | admin` (and future `mobile`).
   - Request context in `api-contracts/common` carries both `channel` and `surface`.
6. **Order Lifecycle Vocabulary:**
   - `domain/order-lifecycle/` owns shared status labels, open/closed grouping, and terminal-state flags across orders, payments, and returns. The backend owns state transitions.
7. **Frontend Validation Boundary:**
   - Frontend `schemas/` validate **shape and format only** (SKU format, tag format, weight precision, purity grades). Business, pricing, and stock invariants are enforced by the backend.
8. **POS Connectivity Posture (ADR 0002):**
   - Billing requires connectivity (degrading to read-only lookups when offline). Do **not** add an offline pending-action queue or local pricing engine unless an accepted ADR explicitly supersedes ADR 0002.

---

## 8. Naming, Spelling, Testing & Feature-Addition Protocol

1. **Binding Conventions:**
   - **British English** is mandatory across directories, contracts, domain models, and identifiers (`catalogue`, `jewellery`, `organisation`, `normalise`). Never introduce American equivalents (`catalog`, `jewelry`).
   - Directory names use lowercase `kebab-case` (except Next.js route syntax `(group)` and `[param]`).
   - `api-contracts` uses the single resource name `shipping` (storefront feature/UI uses `delivery`).
   - App-local `lib/utils/` holds generic helpers only; promote to `packages/ui` only when two apps need a generic UI helper.
2. **Testing Placement:**
   - Unit tests live co-located beside source (`*.test.ts` / `*.test.tsx`).
   - Root `tests/` (`e2e/`, `contract/`, `security/`, `accessibility/`, `performance/`) is **exclusively** for cross-app suites.
   - POS and omnichannel E2E suites run against `apps/pos/src/lib/devices/*/simulator.ts`.
3. **Mandatory Feature-Addition Protocol (Follow in Order):**
   1. Verify the request does not violate Section 1 (Phase Gate) or Section 2 (Mistakes/ADRs).
   2. Identify the target app (`storefront`, `pos`, or `admin`) and check `docs/architecture/glossary.md` for canonical naming.
   3. Check `packages/api-contracts/src/` and `packages/domain/src/` for existing contracts, value objects, and `from-wire.ts` mappers; add pure contract/domain additions only if genuinely new backend resources/value objects require them.
   4. Check `packages/ui` and `packages/commerce-ui` for reusable props-only display primitives before writing feature UI.
   5. Implement inside the target app's canonical `features/<feature>/` slice following that app's slice template, splitting `index.ts` (client-safe) and `server.ts` (server-only).
   6. Add/update authenticated `dal/` (with `verifySession` for `private`, POS, and admin) or `dal/public/` (session-free for public storefront reads), keeping `src/app/` strictly routing-only.
   7. Co-locate unit tests, verify ESLint boundary rules pass, and confirm **zero** architectural folders or cross-app boundaries were altered.

---

## 9. Page Section Placement, Composition & Experience Rules

To keep pages scalable as the catalogue and teams grow while delivering fast, consistent UX across every channel:

1. **Strict Feature Ownership (Where Sections Live):**
   - **Never** create a global `src/sections/` or `components/sections/` catch-all folder, and **never** inline section markup or data-fetching logic inside `src/app/**/page.tsx`.
   - Every section MUST live inside its owning feature slice's `components/` folder (e.g. `features/content/components/hero-section.tsx`, `features/catalogue/components/featured-collections-section.tsx`, `features/promotions/components/promo-banner-section.tsx`, `features/product-detail/components/`), and be exported via that feature's `index.ts` (client-safe) or `server.ts` (server-only wrapper).
   - Shared commerce and UI primitives inside sections (`ProductCard`, `MoneyText`, `WeightText`, `PurityBadge`, `StockStatus`, `PriceBreakdown`, `StatusBadge`) MUST come from `packages/commerce-ui` or `packages/ui` — never reimplemented inside individual sections.
2. **Thin `page.tsx` Composition & Semantic Structure:**
   - `page.tsx` acts strictly as a vertical section composer inside `<main>` (zero business logic, zero direct `api-client` calls, zero ad-hoc layout hacks).
   - Every section renders a semantic `<section>` landmark (with `aria-labelledby` when titled). Enforce **exactly one `<h1>` per page** inside the primary above-the-fold hero or page-title section; all subsequent sections start at `<h2>` in strict heading hierarchy.
   - Sections MUST be independent, reorderable, and removable without breaking neighbours. When a section has no active data (e.g. no live promotions or empty optional slot), it MUST return `null` cleanly rather than rendering an empty gap or broken frame.
3. **Scalability — RSC-First, Props-In & Static/Volatile Separation:**
   - Default every section to a **React Server Component (RSC)**; push `"use client"` down to the smallest interactive leaf (carousel controls, variant selector, filter drawer, wishlist toggle).
   - Keep sections data-driven via domain-typed view-model props from `features/<owner>/types.ts` — never raw wire DTOs from `api-contracts`, and never hardcoded campaign copy inside reusable section components.
   - Separate static/ISR sections (`dal/public/`) from volatile sections (live metal-rate pricing, store/online stock, customer-specific state). Wrap volatile or slower sections in `<Suspense fallback={<ShapeMatchedSkeleton />}>` so static above-the-fold content streams immediately without waiting for dynamic data.
4. **Best-Experience Performance, Visual Rhythm & Channel Density:**
   - **Above-the-fold LCP priority:** The first visible section (Hero or PDP primary gallery) loads media eagerly (`priority` / high fetch priority) with explicit aspect ratios; below-the-fold sections lazy-load media and reserve explicit dimensions to maintain **zero CLS**.
   - **Design-token rhythm:** All section vertical rhythm, container max-widths, spacing, typography, and colours MUST consume `packages/design-tokens` CSS variables — no hardcoded pixel magic numbers.
   - **Channel-appropriate density:** Storefront sections optimise for mobile-first visual storytelling and scannable hierarchy; POS sections optimise for touch targets, keyboard/barcode shortcuts, and zero-scroll primary actions; Admin sections optimise for dense `data-grid/` tables and filter bars. Never share section layouts across channels.

