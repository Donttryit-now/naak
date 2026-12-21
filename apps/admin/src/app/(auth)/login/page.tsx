"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/admin/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setErrorMsg(data.error?.message ?? "Invalid staff credentials.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setErrorMsg("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background:
          "radial-gradient(circle at top, #f4f4f5 0%, #fafafa 48%, #f1f1f3 100%)",
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="admin-card"
        style={{
          width: "100%",
          maxWidth: 420,
          padding: 36,
          display: "flex",
          flexDirection: "column",
          gap: 18,
          boxShadow: "0 12px 32px rgba(11, 12, 16, 0.06)",
        }}
      >
        <div
          style={{
            borderBottom: "1px solid var(--admin-border)",
            paddingBottom: 16,
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "var(--admin-ink-subtle)",
              marginBottom: 8,
            }}
          >
            Silver Atelier · Back Office
          </div>
          <h1
            style={{
              margin: "0 0 4px",
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: "-0.02em",
            }}
          >
            Staff Sign In
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "var(--admin-ink-subtle)" }}>
            Protected by RBAC, rate limiting, and HttpOnly edge sessions.
          </p>
        </div>

        <label
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 6,
            fontSize: 12,
            fontWeight: 500,
            color: "var(--admin-ink-muted)",
          }}
        >
          <span>Work Email</span>
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@silverstore.in"
            className="admin-input"
            style={{ height: 42 }}
          />
        </label>

        <label
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 6,
            fontSize: 12,
            fontWeight: 500,
            color: "var(--admin-ink-muted)",
          }}
        >
          <span>Password</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="admin-input"
            style={{ height: 42 }}
          />
        </label>

        {errorMsg ? (
          <p
            role="alert"
            style={{
              margin: 0,
              padding: "10px 12px",
              borderRadius: 6,
              background: "var(--admin-danger-bg)",
              border: "1px solid var(--admin-danger-border)",
              color: "var(--admin-danger-ink)",
              fontSize: 12,
            }}
          >
            {errorMsg}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="admin-btn-primary"
          style={{ height: 42, marginTop: 4 }}
        >
          {submitting ? "Verifying credentials..." : "Sign In to Console"}
        </button>
      </form>
    </main>
  );
}
