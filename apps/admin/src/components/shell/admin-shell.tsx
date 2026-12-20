"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Overview", meta: "LIVE" },
  { href: "/orders", label: "Orders & Dispatch", meta: "" },
  { href: "/products", label: "Catalogue & Media", meta: "" },
  { href: "/pricing/metal-rates", label: "Silver Rates", meta: "IBJA" },
  { href: "/inventory", label: "Inventory & Stores", meta: "" },
  { href: "/audit-log", label: "Audit Ledger", meta: "WORM" },
];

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
          width: 248,
          background: "var(--admin-sidebar-bg)",
          color: "#f4f4f5",
          display: "flex",
          flexDirection: "column",
          padding: "24px 14px 20px",
          flexShrink: 0,
          borderRight: "1px solid var(--admin-sidebar-border)",
        }}
      >
        <div
          style={{
            padding: "0 10px 22px",
            borderBottom: "1px solid var(--admin-sidebar-border)",
            marginBottom: 18,
          }}
        >
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#ffffff",
            }}
          >
            Silver Atelier
          </div>
          <div
            style={{
              marginTop: 4,
              fontSize: 11,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--admin-platinum)",
            }}
          >
            Operations Console
          </div>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 12px",
                  borderRadius: 6,
                  fontSize: 13,
                  fontWeight: active ? 600 : 400,
                  textDecoration: "none",
                  background: active ? "rgba(255,255,255,0.10)" : "transparent",
                  color: active ? "#ffffff" : "#a1a1aa",
                  borderLeft: active
                    ? "2px solid #e4e4e7"
                    : "2px solid transparent",
                  transition: "background 120ms ease, color 120ms ease",
                }}
              >
                <span>{item.label}</span>
                {item.meta ? (
                  <span
                    style={{
                      fontSize: 9,
                      letterSpacing: "0.08em",
                      padding: "2px 6px",
                      borderRadius: 999,
                      background: active
                        ? "rgba(255,255,255,0.16)"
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
        </nav>

        <div
          style={{
            borderTop: "1px solid var(--admin-sidebar-border)",
            padding: "16px 10px 0",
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
              marginTop: 6,
              marginBottom: 14,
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
            padding: "0 32px",
            fontSize: 12,
            color: "var(--admin-ink-subtle)",
          }}
        >
          <span style={{ letterSpacing: "0.04em", textTransform: "uppercase" }}>
            Cloudflare Workers · D1 · R2 Vault
          </span>
          <span className="admin-badge admin-badge-ok">Edge Secured</span>
        </header>
        <main style={{ flex: 1, minWidth: 0, padding: "28px 32px 48px", maxWidth: 1320, width: "100%" }}>
          {children}
        </main>
      </div>
    </div>
  );
}
