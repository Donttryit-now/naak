import { NextRequest, NextResponse } from "next/server";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { adminApiProxy } from "@/lib/server/auth/proxy";
import { fetchAdminStoresAuthorized } from "@/lib/server/dal/admin";

export async function GET() {
  try {
    const res = await fetchAdminStoresAuthorized();
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  return adminApiProxy(req, "/v1/admin/stores", { method: "POST" });
}
