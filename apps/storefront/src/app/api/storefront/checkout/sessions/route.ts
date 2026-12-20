import { NextRequest, NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { createAuthenticatedCheckoutSession } from "@/lib/server/dal/private/checkout";

export async function POST(req: NextRequest) {
  try {
    let body: { addressId?: string; rateSnapshotId?: string } = {};
    try {
      body = (await req.json()) as { addressId?: string; rateSnapshotId?: string };
    } catch {
      body = {};
    }
    const payload: { addressId?: string; rateSnapshotId?: string } = {};
    if (body.addressId?.trim()) payload.addressId = body.addressId.trim();
    if (body.rateSnapshotId?.trim()) {
      payload.rateSnapshotId = body.rateSnapshotId.trim();
    }
    const session = await createAuthenticatedCheckoutSession(payload);
    return NextResponse.json(session, { status: 201 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
