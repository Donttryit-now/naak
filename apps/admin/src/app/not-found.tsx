import Link from "next/link";

export default function NotFound() {
  return (
    <div style={{ padding: 48 }}>
      <h1 style={{ margin: "0 0 12px", fontSize: 24 }}>Page Not Found</h1>
      <Link href="/">Return to Dashboard</Link>
    </div>
  );
}
