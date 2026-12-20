"use client";

export default function RootError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div style={{ padding: 48 }}>
      <h1 style={{ margin: "0 0 12px", fontSize: 24 }}>Something went wrong</h1>
      <button type="button" onClick={reset} style={{ padding: "8px 16px", cursor: "pointer" }}>
        Retry
      </button>
    </div>
  );
}
