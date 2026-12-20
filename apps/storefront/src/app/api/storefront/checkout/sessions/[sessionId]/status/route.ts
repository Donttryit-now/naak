import { NextRequest, NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { fetchAuthenticatedCheckoutStatus } from "@/lib/server/dal/private/checkout";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await context.params;
    const res = await fetchAuthenticatedCheckoutStatus(sessionId);
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
