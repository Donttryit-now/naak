"use client";

import { useState } from "react";

export default function AdminMetalRatesPage() {
  const [rate999Paise, setRate999Paise] = useState("10200");
  const [ttlMinutes, setTtlMinutes] = useState("240");
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleLock(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    setErrorMsg("");
    const res = await fetch("/api/admin/pricing/ibja-lock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        silver999PaisePerGram: Number.parseInt(rate999Paise, 10),
        ttlMinutes: Number.parseInt(ttlMinutes, 10),
      }),
    });
    const data = (await res.json()) as {
      rate?: { snapshotId?: string };
      error?: { message?: string };
    };
    if (!res.ok) {
      setErrorMsg(data.error?.message ?? "Failed to lock rate.");
      return;
    }
    setMessage(`Locked silver rate snapshot: ${data.rate?.snapshotId ?? "ok"}`);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 520 }}>
      <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Silver Rates (IBJA Lock)</h1>
      <form
        onSubmit={(e) => void handleLock(e)}
        style={{
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          padding: 20,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
          <span>999 Silver Rate (paise per gram — e.g. 10200 = ₹102/g)</span>
          <input
            type="number"
            required
            value={rate999Paise}
            onChange={(e) => setRate999Paise(e.target.value)}
            style={{ height: 40, padding: "0 12px", border: "1px solid #d1d5db", borderRadius: 6 }}
          />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
          <span>Validity TTL (minutes)</span>
          <input
            type="number"
            required
            min={5}
            max={1440}
            value={ttlMinutes}
            onChange={(e) => setTtlMinutes(e.target.value)}
            style={{ height: 40, padding: "0 12px", border: "1px solid #d1d5db", borderRadius: 6 }}
          />
        </label>
        <button
          type="submit"
          style={{
            height: 40,
            borderRadius: 6,
            border: 0,
            background: "#111827",
            color: "#ffffff",
            cursor: "pointer",
          }}
        >
          Lock Manual Silver Rate
        </button>
      </form>
      {message ? <p style={{ margin: 0, color: "#047857", fontSize: 13 }}>{message}</p> : null}
      {errorMsg ? <p style={{ margin: 0, color: "#b91c1c", fontSize: 13 }}>{errorMsg}</p> : null}
    </div>
  );
}
