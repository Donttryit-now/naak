import { NextRequest, NextResponse } from "next/server";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { fetchAdminOrdersAuthorized } from "@/lib/server/dal/admin";

export async function GET(req: NextRequest) {
  try {
    const rawLimit = Number(req.nextUrl.searchParams.get("limit") ?? "30");
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 && rawLimit <= 50 ? rawLimit : 30;
    const data = await fetchAdminOrdersAuthorized(limit);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
