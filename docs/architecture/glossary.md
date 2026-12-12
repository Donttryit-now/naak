# Silver Jewellery Retail — Architecture & Domain Glossary

This glossary defines canonical names across code, directory paths, API contracts, and product documentation. British English spelling is mandatory everywhere.

---

## 1. Mandatory Spelling & Naming Rules

| Canonical Term | Forbidden Variants | Scope |
| --- | --- | --- |
| `catalogue` | `catalog` | Directories, routes, feature names, `api-contracts`, identifiers |
| `jewellery` | `jewelry` | Directories, routes, copy, identifiers (`silver-jewellery`, `jewellery-care`) |
| `organisation` | `organization` | SEO structured data, docs, identifiers |
| `normalise` | `normalize` | Error normalisation, helper names |
| `shipping` | `delivery` (in `api-contracts`) | `api-contracts/src/shipping` (canonical contract resource) |
| `delivery` | — | Storefront UI feature/copy (`storefront/src/features/delivery`) backed by `api-contracts/shipping` |

---

## 2. Storefront, POS & Admin Term Disambiguation

| Term | Canonical Owner | Meaning |
| --- | --- | --- |
| `catalogue` (Storefront) | `apps/storefront/src/features/catalogue` | Customer-facing discovery: collections, categories, filter/sort schemas, listing grids. |
| `product-detail` (Storefront) | `apps/storefront/src/features/product-detail` | Product Detail Page (PDP): gallery, variant selection, price breakdown, availability. |
| `catalogue` (POS) | `apps/pos/src/features/catalogue` | In-store lookup: showroom browsing and physical tag/barcode identification. |
| `inventory` (POS / Admin) | `apps/{pos,admin}/src/features/inventory` | Stock position and allocation by store and channel (not product discovery). |
| `products` (Admin) | `apps/admin/src/features/products` | Authoring and master management of designs, SKUs, variants, and media. |
| `collections` (Admin) | `apps/admin/src/features/collections` | Authoring curated storefront/POS product collections. |

---

## 3. Silver Jewellery Domain Concepts

| Concept | Canonical Package / Folder | Definition |
| --- | --- | --- |
| **SKU / Variant** | `packages/domain/src/sku`, `variant` | Design-level and option-matrix level (purity, size, finish). Shared across identical designs. |
| **Tagged Piece** | `packages/domain/src/piece` | An individual physical jewellery item identified by a store barcode/tag, referencing its parent SKU and carrying piece-specific weights and making charges. |
| **Weight (`gross \| net \| less`)** | `packages/domain/src/weight` | Physical mass with unit, precision, and explicit kind: `gross` (total piece), `less` (stones/threads/attachments deducted), `net` (payable silver weight = gross − less). |
| **Purity & Hallmark** | `packages/domain/src/purity`, `admin/features/hallmark-records` | Silver fineness grade (e.g. 925, 999) and official hallmark reference metadata. |
| **Metal Rate Snapshot** | `packages/domain/src/metal-rate` | Time-bounded silver rate snapshot with validity window and staleness rules. Drives volatile price checks. |
| **Price Breakdown** | `packages/domain/src/price-breakdown` | Display-order model for server-computed components (metal value, making charges, stone/less charges, discounts, GST, total). **Frontend never calculates totals.** |
| **Availability** | `packages/domain/src/availability` | Stock status scoped by `channel` and `storeId`. |

---

## 4. Channel, Surface, Identity & Lifecycle

| Concept | Canonical Package / Folder | Allowed Values & Notes |
| --- | --- | --- |
| **Channel** (`channel`) | `packages/domain/src/channel` | Sales channels **only**: `online \| pos`. Used for stock, pricing, orders, and analytics. |
| **Surface** (`surface`) | `packages/domain/src/surface` | Client application identity and capability flags: `storefront \| pos \| admin` (and future `mobile`). Never mix `admin` into `channel`. |
| **Actor Session** | `packages/auth/src/session` | Discriminated actor claims: `customer` (storefront), `staff` (admin), `terminal` (POS = staff + terminalId + storeId + shift). |
| **Order Lifecycle** | `packages/domain/src/order-lifecycle` | Shared status labels, open/closed grouping, and terminal-state flags for orders, payments, and returns. Transitions are backend-enforced. |
| **Terminal** | `apps/pos/features/terminal-session`, `apps/admin/features/stores/terminals` | A registered physical POS workstation bound to a specific store and shift/cash-drawer lifecycle. |
