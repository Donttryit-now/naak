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
      const res = await fetch("/api/admin/auth/login", {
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
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        style={{
          width: "100%",
          maxWidth: 400,
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: 10,
          padding: 32,
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 6px", fontSize: 22, fontWeight: 600 }}>
            Silver Admin Sign In
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "#6b7280" }}>
            Staff operations portal (Cloudflare D1 RBAC)
          </p>
        </div>

        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
          <span>Staff Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@silverstore.in"
            style={{
              height: 40,
              padding: "0 12px",
              border: "1px solid #d1d5db",
              borderRadius: 6,
            }}
          />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
          <span>Password</span>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{
              height: 40,
              padding: "0 12px",
              border: "1px solid #d1d5db",
              borderRadius: 6,
            }}
          />
        </label>

        {errorMsg ? (
          <p role="alert" style={{ margin: 0, color: "#b91c1c", fontSize: 13 }}>
            {errorMsg}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          style={{
            height: 42,
            borderRadius: 6,
            border: 0,
            background: "#111827",
            color: "#ffffff",
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          {submitting ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </main>
  );
}
