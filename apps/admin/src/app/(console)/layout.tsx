import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "../../components/shell/admin-shell";
import { verifySession } from "../../lib/server/auth/session";

export const dynamic = "force-dynamic";

export default async function ConsoleLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await verifySession();
  if (!session) {
    redirect("/login");
  }

  return (
    <AdminShell staffEmail={session.staff.email} staffRole={session.staff.role}>
      {children}
    </AdminShell>
  );
}
