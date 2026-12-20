"use client";

export default function CheckoutError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section
      style={{
        maxWidth: 640,
        marginInline: "auto",
        padding: "64px 24px",
        fontFamily: "var(--font-family-sans)",
      }}
    >
      <h1 style={{ fontSize: 28, fontWeight: 400, margin: "0 0 12px" }}>
        Checkout unavailable
      </h1>
      <p style={{ fontSize: 14, color: "var(--color-text-muted)" }}>
        We could not load your checkout session. Please try again.
      </p>
      <button
        type="button"
        onClick={reset}
        style={{
          marginTop: 16,
          height: 42,
          padding: "0 20px",
          border: "1px solid var(--color-text-primary)",
          background: "var(--color-bg-surface)",
          cursor: "pointer",
        }}
      >
        Retry
      </button>
    </section>
  );
}
