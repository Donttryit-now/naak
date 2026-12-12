# Module Boundaries & Dependency Matrix

This document defines the enforceable import boundaries, per-app slice templates, and ESLint rules for the `silver-jewellery` monorepo. See `AGENTS.md` for the governing rules and `docs/architecture/glossary.md` for canonical terminology.

---

## 1. Package Dependency Matrix

```mermaid
flowchart TD
  contracts["api-contracts (leaf)"]
  domain["domain"] --> contracts
  client["api-client"] --> contracts
  auth["auth (root + /next)"] --> domain
  tokens["design-tokens"]
  ui["ui"] --> tokens
  cui["commerce-ui"] --> ui
  cui --> domain
  analytics["analytics"] --> domain
  testing["testing"] --> contracts
  testing --> domain
  apps["apps: storefront / pos / admin"] --> client
  apps --> cui
  apps --> auth
  apps --> analytics
  apps --> domain
```

| Module | Allowed Internal Imports | Forbidden Imports |
| --- | --- | --- |
| `packages/api-contracts` | None (pure leaf) | Everything internal (`domain`, `api-client`, `apps/*`, React, Next) |
| `packages/domain` | `api-contracts` (**type-only**) | React, Next.js, DOM APIs, `api-client`, `ui`, `commerce-ui`, `apps/*` |
| `packages/api-client` | `api-contracts` | React, Next.js, `domain`, `ui`, `commerce-ui`, `apps/*` |
| `packages/auth` (root) | `domain` | Next.js, React, `api-client`, `apps/*` |
| `packages/auth/next` | `packages/auth` root, `domain`, Next.js (peer) | `apps/*`, `ui`, `commerce-ui` |
| `packages/design-tokens` | None | Everything internal |
| `packages/ui` | `design-tokens` | `domain`, `api-contracts`, `api-client`, `commerce-ui`, `apps/*` |
| `packages/commerce-ui` | `ui`, `domain`, `design-tokens` | `api-contracts`, `api-client`, `auth`, `apps/*` (zero data fetching) |
| `packages/analytics` | `domain` | `api-client`, `ui`, `commerce-ui`, `apps/*` |
| `packages/observability` | None (or peer config) | `domain`, `api-contracts`, `apps/*` |
| `packages/testing` | `api-contracts`, `domain` | `apps/*` (no app-local device ports or feature imports) |
| `apps/{storefront,pos,admin}` | `packages/*` (respecting `/next` and `server.ts` rules) | Other `apps/*`, `apps/api` |

---

## 2. Application Isolation Rules

1. **No Cross-App Imports:** `storefront`, `pos`, and `admin` never import from one another or from `apps/api`.
2. **Routing-Only `src/app/`:** Files under `src/app/` only wire routes, metadata, layouts, loading fallbacks, and error boundaries by composing `src/features/*` and `src/components/*`.
3. **Storefront Route-Group Chrome:** `(content)` and `(account)` sit inside `(shop)` so the header/footer chrome mounts once. `(checkout)` and `(auth)` sit outside `(shop)`.
4. **Error Boundary Placement:**
   - All three apps define root `error.tsx` and `global-error.tsx`.
   - Storefront defines `(shop)/error.tsx`, `(shop)/(account)/account/error.tsx`, and `(checkout)/checkout/error.tsx`.
   - POS defines `(terminal)/error.tsx` and `(terminal)/billing/error.tsx`, with device, metal-rate, and bill-draft providers mounted in `(terminal)/layout.tsx` above `(terminal)/error.tsx`.
   - Admin defines `(console)/error.tsx`.

---

## 3. Feature Slice Templates & Entry Points

### 3.1 Dual Entry Points (Mandatory)

Every feature slice under `apps/<app>/src/features/<feature>/` exposes two barrels:
- `index.ts` — **client-safe** public API (components, client hooks, view-model types, client validation schemas).
- `server.ts` — **server-only** public API (queries, Server Actions, server mutations).

**Rules:**
- Cross-feature imports MUST target `../<feature>` (`index.ts`) or `../<feature>/server` (`server.ts`). Deep imports (`../<feature>/components/...` or `../<feature>/queries/...`) are forbidden.
- Client components, client hooks, and `index.ts` files MUST NEVER import `server.ts` or `lib/server/**`.
- Feature imports MUST be **acyclic**.
- Orchestrator features (`storefront/features/checkout`, `pos/features/billing`) depend **downward only**; leaf features never import an orchestrator.
- `storefront/features/catalogue` owns listing filter/sort schemas; `storefront/features/search` imports those schemas from `catalogue`.

### 3.2 Per-App Slice Layout

| Folder / File | Storefront | POS | Admin | Notes |
| --- | --- | --- | --- | --- |
| `components/` | Yes | Yes | Yes | Feature-specific UI |
| `hooks/` | Optional | Yes | Yes | Client behaviour |
| `queries/` | Yes | Yes | Yes | Server reads via `lib/server/dal` |
| `actions/` / `mutations/` | `actions/` (e.g. `cart`) | `mutations/` | `mutations/` | Write operations; verify session in every action/mutation |
| `schemas/` | Yes | Yes | Yes | Shape/format validation derived from `api-contracts` |
| `state/` | Where needed (e.g. `cart` drawer) | Where needed (e.g. `billing` draft) | Optional | Client UI/draft state only |
| `types.ts` | Yes | Yes | Yes | View-models built from `domain` types |
| `index.ts` | Mandatory | Mandatory | Mandatory | Client-safe exports |
| `server.ts` | Mandatory | Mandatory | Mandatory | Server-only exports |

### 3.3 Section Placement & Composition

- **Placement:** Page sections live inside their owning feature's `components/` directory (`apps/<app>/src/features/<feature>/components/*-section.tsx`) and are consumed through `index.ts` (client-safe) or `server.ts` (server-only). Global `src/sections/` or `components/sections/` catch-all folders are forbidden.
- **Composition:** `src/app/**/page.tsx` only composes exported sections vertically inside `<main>` (one `<h1>` in the primary top section; `<h2>`+ for subsequent `<section>` landmarks; empty optional sections return `null`).
- **Streaming & caching seam:** Static/ISR sections read via `dal/public/` and render immediately; volatile sections (metal-rate pricing, live availability, private customer state) stream behind `<Suspense>` boundaries with shape-matched skeletons.

---

## 4. Data Access, Auth & Wire-to-Domain Mapping

1. **Transport vs DAL:** `packages/api-client` performs typed HTTP calls and returns raw wire types. App `lib/server/dal/` adds session verification, caching/revalidation tags, and wire-to-domain conversion via `packages/domain/*/from-wire.ts`.
2. **Storefront DAL Split:**
   - `apps/storefront/src/lib/server/dal/public/` — session-free, cookie-free, cache-tagged. Strictly forbidden from importing `lib/server/auth`, `cookies()`, or `headers()`.
   - `apps/storefront/src/lib/server/dal/private/` — per-customer operations; every exported function calls `verifySession` from `lib/server/auth`.
3. **Volatile Seam in Product Detail:**
   - `storefront/features/product-detail/queries/product-content.ts` fetches static catalogue attributes (revalidated on catalogue updates).
   - `storefront/features/product-detail/queries/price-and-availability.ts` fetches live pricing and stock bound to the `metal-rate` validity window.
4. **Auth Enforcement:** `proxy.ts` and `layout.tsx` perform optimistic UX redirects only. Authoritative enforcement happens via `verifySession` inside `dal/private/*`, all POS/admin DAL modules, and every Server Action.

---

## 5. Quarantined App-Local Modules

- **POS Hardware (`apps/pos/src/lib/devices/`):** Each device (`scanner`, `scale`, `printer`, `card-terminal`) contains `{port.ts, adapter.ts, simulator.ts}`. Simulator mode is switched via `apps/pos/src/lib/config/`. Never place device simulators in `packages/testing/`.
- **Storefront SEO (`apps/storefront/src/lib/seo/`):** Owns `metadata.ts`, `structured-data/`, `canonical.ts`, and `sitemap-sources.ts`.
- **Admin Data Grid (`apps/admin/src/components/data-grid/`):** Dense tables, filter bars, bulk actions, and pagination stay app-local unless a second app requires the exact component.
- **`lib/utils/`:** Generic non-domain helpers only. Promote to `packages/ui` only when two apps share a generic UI helper.

---

## 6. ESLint Enforcement Rules (`packages/eslint-config`)

`packages/eslint-config` enforces:
1. Package dependency matrix (Section 1) including type-only `domain` → `api-contracts` and no `react`/`next` in `domain`, `api-contracts`, `api-client`, or `auth` root.
2. App isolation (zero imports across `apps/*` or from `apps/api`).
3. No deep cross-feature imports (must use `index.ts` or `server.ts`) and acyclic feature graph.
4. `server.ts` and `lib/server/**` restricted to server entry points / RSC / Server Actions.
5. `apps/storefront/src/lib/server/dal/public/**` forbidden from importing `lib/server/auth` or Next.js request-session APIs.
6. `packages/commerce-ui` forbidden from importing `api-contracts` or `api-client`.
