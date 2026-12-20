import Link from "next/link";
import { formatInrPaise } from "../../lib/config/api";
import { fetchDashboardOverview } from "../../lib/server/dal/admin";

export default async function AdminDashboardPage() {
  const { rates, products, stores, audit } = await fetchDashboardOverview();

  const cards = [
    {
      label: "Active Products",
      value: String(products.length),
      href: "/products",
    },
    {
      label: "925 Silver Rate / g",
      value: rates ? formatInrPaise(rates.silver925PerGram.amountMinor) : "—",
      href: "/pricing/metal-rates",
    },
    {
      label: "999 Silver Rate / g",
      value: rates ? formatInrPaise(rates.silver999PerGram.amountMinor) : "—",
      href: "/pricing/metal-rates",
    },
    {
      label: "Stores / Hubs",
      value: String(stores.length),
      href: "/inventory",
    },
    {
      label: "Audit Hash Chain",
      value: audit ? (audit.valid ? "VALID" : "TAMPERED") : "—",
      href: "/audit-log",
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h1 style={{ margin: "0 0 6px", fontSize: 26, fontWeight: 600 }}>
          Operations Dashboard
        </h1>
        <p style={{ margin: 0, fontSize: 14, color: "#6b7280" }}>
          Live Cloudflare D1 overview across catalogue, pricing, stores, and audit ledger.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 16,
        }}
      >
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            style={{
              background: "#ffffff",
              border: "1px solid #e5e7eb",
              borderRadius: 8,
              padding: 20,
              textDecoration: "none",
            }}
          >
            <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 8 }}>
              {card.label}
            </div>
            <div style={{ fontSize: 24, fontWeight: 600 }}>{card.value}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
