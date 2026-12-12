"use client";

export default function ShopError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div style={{ padding: "48px 24px", textAlign: "center" }}>
      <h2>Unable to load this page</h2>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
