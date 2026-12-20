import type { ReactNode } from "react";
import Link from "next/link";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <section
      style={{
        maxWidth: 1120,
        marginInline: "auto",
        padding: "40px 24px 72px",
        fontFamily: "var(--font-family-sans)",
      }}
    >
      <nav
        aria-label="Account navigation"
        style={{
          display: "flex",
          gap: 20,
          borderBottom: "1px solid var(--color-border-subtle)",
          paddingBottom: 14,
          marginBottom: 28,
          fontSize: 14,
        }}
      >
        <Link href="/account" style={{ color: "var(--color-text-primary)" }}>
          Overview
        </Link>
        <Link
          href="/account/orders"
          style={{ color: "var(--color-text-primary)" }}
        >
          Orders
        </Link>
        <Link href="/wishlist" style={{ color: "var(--color-text-primary)" }}>
          Wishlist
        </Link>
      </nav>
      {children}
    </section>
  );
}
