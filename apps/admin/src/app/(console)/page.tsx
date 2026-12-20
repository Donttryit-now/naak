import Link from "next/link";
import { formatInrPaise } from "../../lib/config/api";
import { fetchAdminOrdersAuthorized, fetchDashboardOverview } from "../../lib/server/dal/admin";

export default async function AdminDashboardPage() {
  const [{ rates, products, stores, audit }, ordersPage] = await Promise.all([
    fetchDashboardOverview(),
    fetchAdminOrdersAuthorized(5).catch(() => null),
  ]);

  const metrics = [
    {
      label: "Active Catalogue",
      value: String(products.length),
      hint: "Hallmarked SKUs",
      href: "/products",
    },
    {
      label: "925 Silver / g",
      value: rates ? formatInrPaise(rates.silver925PerGram.amountMinor) : "—",
      hint: rates ? `Source: ${rates.source}` : "No rate snapshot",
      href: "/pricing/metal-rates",
    },
    {
      label: "999 Silver / g",
      value: rates ? formatInrPaise(rates.silver999PerGram.amountMinor) : "—",
      hint: "Fine silver bullion",
      href: "/pricing/metal-rates",
    },
    {
      label: "Recent Orders",
      value: ordersPage ? String(ordersPage.items.length) : "—",
      hint: "Latest fetched",
      href: "/orders",
    },
    {
      label: "Stores & Hubs",
      value: String(stores.length),
      hint: "Showrooms & vaults",
      href: "/inventory",
    },
    {
      label: "Audit Ledger",
      value: audit ? (audit.valid ? "VERIFIED" : "ALERT") : "—",
      hint: "SHA-256 hash chain",
      href: "/audit-log",
      tone: audit?.valid ? "ok" : audit ? "danger" : "neutral",
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: 26, fontWeight: 600, letterSpacing: "-0.02em" }}>
            Operations Overview
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Authoritative Cloudflare D1 telemetry across catalogue, IBJA rates, fulfilment, and compliance ledger.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link
            href="/products"
            className="admin-btn-outline"
            style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
          >
            Manage Catalogue
          </Link>
          <Link
            href="/orders"
            className="admin-btn-primary"
            style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
          >
            View Orders
          </Link>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 14,
        }}
      >
        {metrics.map((m) => (
          <Link
            key={m.label}
            href={m.href}
            className="admin-card"
            style={{
              padding: "18px 20px",
              textDecoration: "none",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
                color: "var(--admin-ink-subtle)",
              }}
            >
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
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Quick Operations</h2>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 12,
          }}
        >
          {[
            { href: "/orders", title: "Orders & Dispatch", desc: "Inspect invoices and initiate insured shipments." },
            { href: "/products", title: "Catalogue & R2 Media", desc: "Create hallmarked SKUs and upload studio imagery." },
            { href: "/pricing/metal-rates", title: "Lock Silver Rate", desc: "Apply daily IBJA 999/990/925 rate snapshot." },
            { href: "/audit-log", title: "Verify Audit Chain", desc: "Run cryptographic integrity verification across logs." },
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
              <div style={{ fontSize: 12, color: "var(--admin-ink-subtle)", lineHeight: 1.45 }}>
                {item.desc}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
