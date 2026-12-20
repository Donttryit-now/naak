import { NextResponse } from "next/server";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { fetchAdminStoresAuthorized } from "@/lib/server/dal/admin";

export async function GET() {
  try {
    const res = await fetchAdminStoresAuthorized();
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
