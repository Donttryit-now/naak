import { NextResponse } from "next/server";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { fetchAuditLogsAuthorized } from "@/lib/server/dal/admin";

export async function GET() {
  try {
    const res = await fetchAuditLogsAuthorized(30);
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
