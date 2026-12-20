import { NextRequest, NextResponse } from "next/server";
import type { SetInventoryBalanceRequest } from "@silver/api-contracts";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { setInventoryBalanceAuthorized } from "@/lib/server/dal/admin";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SetInventoryBalanceRequest;
    const res = await setInventoryBalanceAuthorized(body);
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
