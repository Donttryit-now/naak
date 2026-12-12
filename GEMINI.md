# Gemini / Antigravity Workspace Rules (`GEMINI.md`)

`AGENTS.md` at the repository root is the **binding architectural constitution** for `silver-jewellery`. Before creating, moving, renaming, or editing any file, read `AGENTS.md`, `docs/architecture/module-boundaries.md`, and `docs/architecture/glossary.md`.

---

## 1. Phase Gate — Zero Pages & No Website Until Commanded

1. **Do NOT create a website, UI, routes, or application code** (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `global-error.tsx`, `not-found.tsx`, `sitemap.ts`, `robots.ts`, `proxy.ts`, `instrumentation*.ts`, `.ts`, `.tsx`, `.js`, `.css`, `.html`, `package.json`) unless the user explicitly instructs you to create that exact route or file.
2. Never generate placeholder pages, sample components, or unrequested starter templates.
3. Preserve empty-directory `.gitkeep` markers until an authorised file is created inside that exact directory.

---

## 2. Mistake, Typo & Conflict Handling Protocol

Whenever a user prompt contains a typo, wrong directory/feature name, ambiguity, or anything contradicting `AGENTS.md`, **NEVER improvise, never create a parallel file/folder, and never work around a rule.**

Respond immediately using this 4-step format and wait for confirmation:
1. **What was requested:** Quote the ambiguous path, spelling, or conflicting instruction.
2. **Rule or canonical target:** Cite the exact section in `AGENTS.md` / `module-boundaries.md` / `glossary.md` and the canonical existing path.
3. **Compliant alternative:** State exactly where the change belongs inside the locked architecture (or which ADR must be ratified first).
4. **Confirmation pause:** Ask the user to confirm before writing any file.

Examples that MUST trigger this pause:
- `catalog/` or `jewelry/` (must be British spelling `catalogue/` / `jewellery/`).
- `api-contracts/src/delivery` (canonical resource name is `shipping`).
- Putting pricing formulas in `packages/domain` or `apps/pos`.
- Putting device simulators in `packages/testing` (must stay in `apps/pos/src/lib/devices/<device>/simulator.ts`).
- Importing `apps/api` or cross-importing between `storefront`, `pos`, and `admin`.
- Adding a new top-level folder, app, package, or `packages/features/`.

---

## 3. Locked Monorepo Topology

Adding a feature **never** changes the repository architecture:
- **Apps:** `storefront` (online SEO/SSR/ISR), `pos` (in-store terminal & devices), `admin` (back-office console), and `api` (backend, never imported by frontend).
- **Packages:** `api-contracts`, `domain`, `api-client`, `auth`, `design-tokens`, `ui`, `commerce-ui`, `observability`, `analytics`, `testing`, `eslint-config`, `typescript-config`.
- **Forbidden without an approved ADR:** new apps, new packages, new top-level directories, micro-frontends, or shared `packages/features/` packages.
- Same-named slices across apps (`payments`, `catalogue`, `orders`, `returns`, `customers`, `inventory`) stay **separate** per app; share only via `packages/`.

---

## 4. Non-Negotiable Architecture, Security & Jewellery Invariants

- **Dependency direction:** `api-contracts` (leaf) ← `domain` (type-only import + `from-wire.ts`, zero React/Next/DOM) & `api-client` (zero React/Next, returns wire types). `ui` ← `commerce-ui` (props-only, imports `domain` + `design-tokens`, never `api-contracts`/`api-client`). `auth` root stays framework-free; Next.js adapter lives strictly behind `/next`.
- **Dual feature entry points:** Every slice exposes `index.ts` (client-safe) and `server.ts` (server-only). Zero deep imports across features; zero circular feature imports; `checkout` and `billing` depend downward only.
- **Routing-only `src/app/`:** Pages only compose features. Storefront `(content)` and `(account)` stay nested inside `(shop)`; `(checkout)` and `(auth)` stay outside.
- **Error boundaries:** Segment `error.tsx` required in `(shop)`, `account`, `checkout`, POS `(terminal)`, POS `billing`, and admin `(console)`, plus `global-error.tsx` in all three apps. POS providers sit above `(terminal)/error.tsx`.
- **Storefront DAL & volatile seam:** `dal/public/` cannot touch session or cookies. `product-detail/queries/` separates `product-content.ts` (static) from `price-and-availability.ts` (metal-rate window).
- **Auth enforcement:** `proxy.ts` and `layout.tsx` do optimistic redirects only. Every storefront `dal/private/*`, every POS/admin DAL module, and every Server Action MUST call `verifySession` from `lib/server/auth`.
- **No frontend pricing engine:** Backend computes all metal values, making charges, discounts, GST, and totals. `domain/price-breakdown` models display order only; POS `billing` uses server-supplied totals.
- **Jewellery domain models:** `domain/piece` (tagged item) ≠ `domain/sku` / `domain/variant`. `domain/weight` includes `gross | net | less`. `domain/channel` (`online | pos`) ≠ `domain/surface` (`storefront | pos | admin`). `domain/order-lifecycle` feeds `commerce-ui/status-badge`.
- **Quarantines:** POS hardware stays in `apps/pos/src/lib/devices/`; storefront SEO stays in `apps/storefront/src/lib/seo/`; admin tables/filter bars stay in `apps/admin/src/components/data-grid/`.

---

## 5. Section Placement, Composition & Experience Rules

- **Feature ownership only:** Every page section lives inside `features/<owner>/components/*-section.tsx` and is exported via `index.ts` or `server.ts`. Never create a global `src/sections/` folder or inline section UI/logic in `src/app/**/page.tsx`.
- **Thin `page.tsx` composition:** `page.tsx` only composes sections vertically inside `<main>`. Enforce **one `<h1>` per page** (in the top hero/title section) and `<h2>`+ in subsequent `<section>` landmarks; empty optional sections return `null`.
- **RSC-first + streaming seam:** Default sections to React Server Components with `"use client"` pushed to small interactive leaves, accepting domain view-model props (via `commerce-ui`/`ui`). Wrap volatile/slow sections (live metal-rate pricing, stock, customer state) in `<Suspense>` with shape-matched skeletons so static ISR sections render at once.
- **Performance & tokens:** Eagerly load above-the-fold LCP media (`priority`), lazy-load below-the-fold media with reserved aspect ratios (zero CLS), and use `packages/design-tokens` CSS variables for all spacing, containers, typography, and colours. Keep layout density channel-specific (storefront vs POS vs admin).

---

## 6. Mandatory Preflight Checklist (Run Before Any Write Tool)

Before calling `write_file`, `edit_file`, or creating directories:
1. Is this explicitly authorised by the user (and not creating unrequested website/pages)?
2. Are all paths spelled in canonical British English matching `glossary.md`?
3. Does the placement honour `module-boundaries.md`, the package matrix, and `index.ts`/`server.ts` separation?
4. Do any page sections live in their owning `features/<owner>/components/` slice and stream volatile data via `<Suspense>` rather than bloating `src/app/`?
5. If the change involves private customer data, POS, admin, or a Server Action, does it enforce `verifySession` inside the DAL/action?
6. Does it keep all pricing math on the backend and leave the locked folder architecture unchanged?

If any answer is **No** or **Unclear**, stop and ask the user.
