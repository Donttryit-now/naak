import { NextResponse } from "next/server";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { verifyAuditChainAuthorized } from "@/lib/server/dal/admin";

export async function GET() {
  try {
    const res = await verifyAuditChainAuthorized();
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
