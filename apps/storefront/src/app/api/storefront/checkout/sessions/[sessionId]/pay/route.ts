import { NextRequest, NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { payAuthenticatedCheckoutSession } from "@/lib/server/dal/private/checkout";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await context.params;
    const idempotencyKey =
      req.headers.get("idempotency-key")?.trim() || crypto.randomUUID();
    const res = await payAuthenticatedCheckoutSession(sessionId, idempotencyKey);
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
