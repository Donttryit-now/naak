"use client";

export default function AccountError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div style={{ padding: "24px 0" }}>
      <h1 style={{ fontSize: 24, fontWeight: 400, margin: "0 0 10px" }}>
        Unable to load account
      </h1>
      <button
        type="button"
        onClick={reset}
        style={{
          height: 40,
          padding: "0 18px",
          border: "1px solid var(--color-text-primary)",
          background: "var(--color-bg-surface)",
          cursor: "pointer",
        }}
      >
        Try again
      </button>
    </div>
  );
}
