"use client";

export default function ConsoleError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div style={{ padding: 24, background: "#ffffff", border: "1px solid #e5e7eb", borderRadius: 8 }}>
      <h1 style={{ margin: "0 0 10px", fontSize: 20 }}>Console Error</h1>
      <button type="button" onClick={reset} style={{ padding: "8px 16px", cursor: "pointer" }}>
        Retry
      </button>
    </div>
  );
}
