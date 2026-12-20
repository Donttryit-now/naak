import type { ReactNode } from "react";
import Link from "next/link";

export default function CheckoutLayout({ children }: { children: ReactNode }) {
  return (
    <div>
      <header
        style={{
          borderBottom: "1px solid var(--color-border-subtle)",
          padding: "18px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontFamily: "var(--font-family-sans)",
        }}
      >
        <Link
          href="/"
          style={{
            color: "var(--color-text-primary)",
            textDecoration: "none",
            fontSize: 16,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          Silver Jewellery
        </Link>
        <span style={{ fontSize: 12, color: "var(--color-text-muted)" }}>
          Secure Insured Checkout
        </span>
      </header>
      <main>{children}</main>
    </div>
  );
}
