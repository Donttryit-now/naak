import { NextRequest, NextResponse } from "next/server";
import type { UpdateCheckoutSessionRequest } from "@silver/api-contracts";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import {
  fetchAuthenticatedCheckoutSession,
  updateAuthenticatedCheckoutSession,
} from "@/lib/server/dal/private/checkout";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await context.params;
    const session = await fetchAuthenticatedCheckoutSession(sessionId);
    return NextResponse.json(session, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await context.params;
    const body = (await req.json()) as UpdateCheckoutSessionRequest;
    const session = await updateAuthenticatedCheckoutSession(sessionId, body);
    return NextResponse.json(session, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
