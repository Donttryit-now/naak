"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ href: string; label: string; meta?: string }>;
}> = [
  {
    title: "Operations",
    items: [
      { href: "/", label: "Overview", meta: "LIVE" },
      { href: "/orders", label: "Orders & Dispatch" },
      { href: "/returns", label: "Returns & Refunds" },
    ],
  },
  {
    title: "Catalogue & Storefront",
    items: [
      { href: "/products", label: "Products & Media" },
      { href: "/categories", label: "Categories & Collections" },
      { href: "/content", label: "Storefront Content", meta: "CMS" },
    ],
  },
  {
    title: "Silver & Pricing",
    items: [
      { href: "/pricing/metal-rates", label: "Rates & Bullion Rules", meta: "IBJA" },
      { href: "/promotions", label: "Promotions & Coupons" },
    ],
  },
  {
    title: "Stock & Hallmarks",
    items: [
      { href: "/inventory", label: "Inventory & Stores" },
      { href: "/hallmark-records", label: "BIS Hallmarks & Pieces" },
    ],
  },
  {
    title: "Security & System",
    items: [
      { href: "/staff-access", label: "Staff & Roles" },
      { href: "/audit-log", label: "Kill-Switches & Audit", meta: "WORM" },
    ],
  },
];

const STOREFRONT_URL =
  process.env.NEXT_PUBLIC_STOREFRONT_URL ||
  "https://silver-jewellery-storefront.sgms66501.workers.dev";

export function AdminShell({
  staffEmail,
  staffRole,
  children,
}: {
  staffEmail: string;
  staffRole: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "var(--admin-bg)" }}>
      <aside
        style={{
          width: 256,
          background: "var(--admin-sidebar-bg)",
          color: "#f4f4f5",
          display: "flex",
          flexDirection: "column",
          padding: "20px 14px 18px",
          flexShrink: 0,
          borderRight: "1px solid var(--admin-sidebar-border)",
        }}
      >
        <Link
          href="/"
          style={{
            padding: "0 10px 18px",
            borderBottom: "1px solid var(--admin-sidebar-border)",
            marginBottom: 14,
            textDecoration: "none",
            display: "block",
          }}
        >
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#ffffff",
            }}
          >
            Shri Gaajanmaa
          </div>
          <div
            style={{
              marginTop: 3,
              fontSize: 10.5,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--admin-platinum)",
            }}
          >
            Silver Atelier · Admin
          </div>
        </Link>

        <nav style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1, overflowY: "auto" }}>
          {NAV_GROUPS.map((group) => (
            <div key={group.title} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <div
                style={{
                  padding: "0 10px 4px",
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: "0.09em",
                  textTransform: "uppercase",
                  color: "#71717a",
                }}
              >
                {group.title}
              </div>
              {group.items.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "8px 10px",
                      borderRadius: 6,
                      fontSize: 12.5,
                      fontWeight: active ? 600 : 400,
                      textDecoration: "none",
                      background: active ? "rgba(255,255,255,0.11)" : "transparent",
                      color: active ? "#ffffff" : "#a1a1aa",
                      borderLeft: active
                        ? "2px solid #e4e4e7"
                        : "2px solid transparent",
                    }}
                  >
                    <span>{item.label}</span>
                    {item.meta ? (
                      <span
                        style={{
                          fontSize: 9,
                          letterSpacing: "0.07em",
                          padding: "1px 6px",
                          borderRadius: 999,
                          background: active
                            ? "rgba(255,255,255,0.18)"
                            : "rgba(255,255,255,0.06)",
                          color: active ? "#f4f4f5" : "#a1a1aa",
                        }}
                      >
                        {item.meta}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div
          style={{
            borderTop: "1px solid var(--admin-sidebar-border)",
            padding: "14px 10px 0",
            marginTop: 14,
            fontSize: 12,
            color: "#a1a1aa",
          }}
        >
          <div
            style={{
              color: "#f4f4f5",
              fontWeight: 500,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {staffEmail}
          </div>
          <div
            style={{
              marginTop: 5,
              marginBottom: 12,
              display: "inline-block",
              fontSize: 10,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              padding: "2px 7px",
              borderRadius: 4,
              border: "1px solid rgba(255,255,255,0.16)",
              color: "#d4d4d8",
            }}
          >
            {staffRole}
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: 6,
              border: "1px solid rgba(255,255,255,0.18)",
              background: "transparent",
              color: "#f4f4f5",
              cursor: "pointer",
              fontSize: 12,
              fontWeight: 500,
            }}
          >
            Sign Out
          </button>
        </div>
      </aside>

      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <header
          style={{
            height: 54,
            background: "#ffffff",
            borderBottom: "1px solid var(--admin-border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 28px",
            fontSize: 12,
            color: "var(--admin-ink-subtle)",
          }}
        >
          <span style={{ letterSpacing: "0.04em", textTransform: "uppercase", fontSize: 11 }}>
            Cloudflare Workers · D1 · R2 · Zero-Drift Indian Pricing
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <a
              href={STOREFRONT_URL}
              target="_blank"
              rel="noreferrer"
              className="admin-btn-outline"
              style={{ display: "inline-flex", alignItems: "center", height: 30, textDecoration: "none" }}
            >
              Open Live Storefront ↗
            </a>
            <span className="admin-badge admin-badge-ok">Edge Secured</span>
          </div>
        </header>
        <main
          style={{
            flex: 1,
            minWidth: 0,
            padding: "26px 28px 56px",
            maxWidth: 1360,
            width: "100%",
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
