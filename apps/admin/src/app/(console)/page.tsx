import Link from "next/link";
import { InfoBar } from "../../components/ui/info-bar";
import { formatInrPaise, getAdminApiBaseUrl } from "../../lib/config/api";
import { verifySession } from "../../lib/server/auth/session";
import { fetchAdminOrdersAuthorized, fetchDashboardOverview } from "../../lib/server/dal/admin";

async function fetchFlagsSummary(accessToken: string): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(`${getAdminApiBaseUrl()}/v1/admin/system/flags`, {
      headers: { Authorization: `Bearer ${accessToken}`, "X-Surface": "admin" },
      cache: "no-store",
    });
    if (!res.ok) return {};
    const data = (await res.json()) as { flags?: Record<string, unknown> };
    return data.flags ?? {};
  } catch {
    return {};
  }
}

export default async function AdminDashboardPage() {
  const session = await verifySession();
  const [{ rates, products, stores, audit }, ordersPage, flags] = await Promise.all([
    fetchDashboardOverview(),
    fetchAdminOrdersAuthorized(10).catch(() => null),
    session ? fetchFlagsSummary(session.accessToken) : Promise.resolve({} as Record<string, unknown>),
  ]);

  const checkoutOn = flags.CHECKOUT_ENABLED !== false;
  const codOn = flags.COD_GLOBAL_ENABLED !== false;
  const maintenanceOn = flags.MAINTENANCE_MODE === true;

  const metrics = [
    { label: "Active Products", value: String(products.length), hint: "Live on Storefront", href: "/products" },
    { label: "925 Sterling / g", value: rates ? formatInrPaise(rates.silver925PerGram.amountMinor) : "—", hint: rates ? `Source: ${rates.source}` : "No rate", href: "/pricing/metal-rates" },
    { label: "999 Fine / g", value: rates ? formatInrPaise(rates.silver999PerGram.amountMinor) : "—", hint: "Bullion benchmark", href: "/pricing/metal-rates" },
    { label: "Recent Orders", value: ordersPage ? String(ordersPage.items.length) : "—", hint: "Latest fetched", href: "/orders" },
    { label: "Stores & Vaults", value: String(stores.length), hint: "Online + Showrooms", href: "/inventory" },
    {
      label: "Audit Hash Chain",
      value: audit ? (audit.valid ? "VERIFIED" : "ALERT") : "—",
      hint: "WORM SHA-256 ledger",
      href: "/audit-log",
      tone: audit?.valid ? "ok" : audit ? "danger" : "neutral",
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: 26, fontWeight: 600, letterSpacing: "-0.02em" }}>
            Operations Overview
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Real-time control centre for Shri Gaajanmaa Silver across D1, R2, pricing, and compliance.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span className={checkoutOn ? "admin-badge admin-badge-ok" : "admin-badge admin-badge-danger"}>
            Checkout: {checkoutOn ? "ON" : "PAUSED"}
          </span>
          <span className={codOn ? "admin-badge admin-badge-ok" : "admin-badge admin-badge-warn"}>
            COD: {codOn ? "ON" : "OFF"}
          </span>
          <span className={maintenanceOn ? "admin-badge admin-badge-danger" : "admin-badge admin-badge-ok"}>
            Maintenance: {maintenanceOn ? "ON" : "OFF"}
          </span>
        </div>
      </div>

      <InfoBar
        title="How this Admin Console works"
        description="Every change you save here writes directly to your Cloudflare D1 database and purges the edge cache automatically. Nothing is mocked—look for the small (i) icon next to any setting to check what it affects before saving."
        affects={["Live Storefront", "Pricing & GST Invoices", "Stock & Hallmarks"]}
      />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))", gap: 14 }}>
        {metrics.map((m) => (
          <Link
            key={m.label}
            href={m.href}
            className="admin-card"
            style={{ padding: "18px 20px", textDecoration: "none", display: "flex", flexDirection: "column", gap: 8 }}
          >
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", color: "var(--admin-ink-subtle)" }}>
              {m.label}
            </div>
            <div
              className="admin-tabular"
              style={{
                fontSize: 24,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color:
                  m.tone === "ok"
                    ? "var(--admin-success-ink)"
                    : m.tone === "danger"
                      ? "var(--admin-danger-ink)"
                      : "var(--admin-ink)",
              }}
            >
              {m.value}
            </div>
            <div style={{ fontSize: 12, color: "var(--admin-ink-subtle)" }}>{m.hint}</div>
          </Link>
        ))}
      </div>

      <section className="admin-card" style={{ padding: 22 }}>
        <h2 style={{ margin: "0 0 14px", fontSize: 15, fontWeight: 600 }}>Control Shortcuts</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          {[
            { href: "/content", title: "Edit Storefront Sections", desc: "Change hero banner, headings, gender/occasion cards, and guides." },
            { href: "/products", title: "Products & R2 Media", desc: "Edit existing SKUs, making charges, status, and studio photos." },
            { href: "/categories", title: "Categories & Collections", desc: "Update HSN codes, return windows, and collection banners." },
            { href: "/pricing/metal-rates", title: "Rates & Bullion Rules", desc: "Lock IBJA silver rate, edit import duty %, spread %, and GST." },
            { href: "/orders", title: "Orders & Dispatch", desc: "Manage packing, seal proofs, shipments, and WORM GST invoices." },
            { href: "/returns", title: "Returns & Refunds", desc: "Quarantine unboxing check, QC decision, and Maker-Checker refunds." },
            { href: "/hallmark-records", title: "BIS Hallmarks & Pieces", desc: "Register tagged silver pieces and attach HUID certificates." },
            { href: "/promotions", title: "Promotions & Coupons", desc: "Create flat ₹, order %, or making-charge discount codes." },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              style={{
                padding: 14,
                borderRadius: 8,
                border: "1px solid var(--admin-border)",
                background: "var(--admin-bg)",
                textDecoration: "none",
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{item.title}</div>
              <div style={{ fontSize: 12, color: "var(--admin-ink-subtle)", lineHeight: 1.45 }}>{item.desc}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
