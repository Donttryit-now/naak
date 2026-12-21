import { NextRequest, NextResponse } from "next/server";
import { VerifyRazorpayPaymentRequestSchema } from "@silver/api-contracts";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { verifyAuthenticatedRazorpayPayment } from "@/lib/server/dal/private/checkout";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await context.params;
    const raw = await req.json();
    const body = VerifyRazorpayPaymentRequestSchema.parse(raw);
    const res = await verifyAuthenticatedRazorpayPayment(sessionId, body);
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}

