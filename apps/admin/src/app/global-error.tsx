"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ padding: 48, fontFamily: "system-ui, sans-serif" }}>
        <h1>Admin Console Error</h1>
        <button type="button" onClick={reset}>
          Reload
        </button>
      </body>
    </html>
  );
}
