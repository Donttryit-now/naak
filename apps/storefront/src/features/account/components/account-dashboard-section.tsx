"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  CustomerAddressDto,
  CustomerProfile,
} from "@silver/api-contracts";
import { AuthModal } from "../../auth";

export function AccountDashboardSection() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddressDto[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  async function loadAccount() {
    setLoading(true);
    try {
      const meRes = await fetch("/api/storefront/auth/me", {
        cache: "no-store",
      });
      const meData = (await meRes.json()) as {
        authenticated?: boolean;
        customer?: CustomerProfile | null;
      };
      if (!meData.authenticated || !meData.customer) {
        setCustomer(null);
        setAddresses([]);
        return;
      }
      setCustomer(meData.customer);

      const addrRes = await fetch("/api/storefront/customers/addresses", {
        cache: "no-store",
      });
      if (addrRes.ok) {
        const addrData = (await addrRes.json()) as {
          items?: CustomerAddressDto[];
        };
        setAddresses(addrData.items ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAccount();
  }, []);

  async function handleLogout() {
    await fetch("/api/storefront/auth/logout", { method: "POST" });
    window.dispatchEvent(new Event("sj:auth-updated"));
    window.dispatchEvent(new Event("sj:cart-updated"));
    window.dispatchEvent(new Event("sj:wishlist-updated"));
    setCustomer(null);
    router.push("/");
  }

  if (loading) {
    return (
      <p style={{ fontSize: 14, color: "var(--color-text-muted)" }}>
        Loading account...
      </p>
    );
  }

  if (!customer) {
    return (
      <div
        style={{
          border: "1px solid var(--color-border-subtle)",
          padding: 32,
          maxWidth: 480,
        }}
      >
        <h1 style={{ margin: "0 0 10px", fontSize: 28, fontWeight: 400 }}>
          My Account
        </h1>
        <p style={{ margin: "0 0 20px", fontSize: 14, color: "var(--color-text-muted)" }}>
          Sign in to manage your saved addresses, wishlist, and order history.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          style={{
            height: 44,
            padding: "0 24px",
            border: "1px solid var(--color-text-primary)",
            background: "var(--color-text-primary)",
            color: "var(--color-text-inverse)",
            cursor: "pointer",
          }}
        >
          Sign In
        </button>
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={() => {
            setAuthModalOpen(false);
            void loadAccount();
          }}
        />
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: 32, fontWeight: 400 }}>
            Welcome, {customer.fullName || customer.phone}
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: "var(--color-text-muted)" }}>
            {customer.phone}
            {customer.email ? ` · ${customer.email}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          style={{
            height: 40,
            padding: "0 20px",
            border: "1px solid var(--color-text-primary)",
            background: "var(--color-bg-surface)",
            cursor: "pointer",
          }}
        >
          Sign Out
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 20,
        }}
      >
        <div
          style={{
            border: "1px solid var(--color-border-subtle)",
            padding: 20,
          }}
        >
          <h2 style={{ margin: "0 0 10px", fontSize: 18, fontWeight: 500 }}>
            Orders &amp; Invoices
          </h2>
          <p style={{ margin: "0 0 16px", fontSize: 14, color: "var(--color-text-muted)" }}>
            Track shipments and review GST tax invoices.
          </p>
          <Link
            href="/account/orders"
            style={{ color: "var(--color-text-primary)", fontSize: 14 }}
          >
            View order history
          </Link>
        </div>

        <div
          style={{
            border: "1px solid var(--color-border-subtle)",
            padding: 20,
          }}
        >
          <h2 style={{ margin: "0 0 10px", fontSize: 18, fontWeight: 500 }}>
            Saved Addresses ({addresses.length})
          </h2>
          {addresses.length === 0 ? (
            <p style={{ margin: 0, fontSize: 14, color: "var(--color-text-muted)" }}>
              No saved addresses yet. Add one during checkout.
            </p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
              {addresses.map((addr) => (
                <li key={addr.id} style={{ marginBottom: 8 }}>
                  <strong>{addr.label}:</strong> {addr.line1}, {addr.city} –{" "}
                  {addr.pincode}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
