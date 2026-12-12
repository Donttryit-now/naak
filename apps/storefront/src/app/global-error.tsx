"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <div style={{ padding: "48px 24px", textAlign: "center" }}>
          <h2>Something went wrong</h2>
          <button type="button" onClick={reset}>
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
