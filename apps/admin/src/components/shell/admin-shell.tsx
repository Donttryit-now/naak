"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard" },
  { href: "/products", label: "Products" },
  { href: "/pricing/metal-rates", label: "Silver Rates" },
  { href: "/inventory", label: "Inventory" },
  { href: "/audit-log", label: "Audit Log" },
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
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <aside
        style={{
          width: 230,
          background: "#111827",
          color: "#f9fafb",
          display: "flex",
          flexDirection: "column",
          padding: "20px 14px",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            padding: "0 10px 20px",
            borderBottom: "1px solid rgba(255,255,255,0.12)",
            marginBottom: 14,
          }}
        >
          Silver Admin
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
                  padding: "10px 12px",
                  borderRadius: 6,
                  fontSize: 14,
                  textDecoration: "none",
                  background: active ? "rgba(255,255,255,0.14)" : "transparent",
                  color: active ? "#ffffff" : "#d1d5db",
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div
          style={{
            borderTop: "1px solid rgba(255,255,255,0.12)",
            paddingTop: 14,
            fontSize: 12,
            color: "#9ca3af",
          }}
        >
          <div style={{ color: "#f3f4f6", marginBottom: 2 }}>{staffEmail}</div>
          <div style={{ marginBottom: 10 }}>{staffRole}</div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: 6,
              border: "1px solid rgba(255,255,255,0.22)",
              background: "transparent",
              color: "#ffffff",
              cursor: "pointer",
              fontSize: 12,
            }}
          >
            Sign Out
          </button>
        </div>
      </aside>
      <main style={{ flex: 1, minWidth: 0, padding: "28px 32px" }}>{children}</main>
    </div>
  );
}
