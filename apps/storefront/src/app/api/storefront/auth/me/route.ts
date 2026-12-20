import { NextResponse } from "next/server";
import { verifySession } from "@/lib/server/auth/session";

export async function GET() {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json({ authenticated: false, customer: null }, { status: 200 });
  }
  return NextResponse.json(
    { authenticated: true, customer: session.customer },
    { status: 200 }
  );
}
