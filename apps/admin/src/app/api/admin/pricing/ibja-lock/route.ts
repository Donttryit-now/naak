import { NextRequest, NextResponse } from "next/server";
import type { AdminIbjaRateLockRequest } from "@silver/api-contracts";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { lockSilverRateAuthorized } from "@/lib/server/dal/admin";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as AdminIbjaRateLockRequest;
    const res = await lockSilverRateAuthorized(body);
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
