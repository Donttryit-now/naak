import { NextRequest, NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { fetchAuthenticatedOrderDetail } from "@/lib/server/dal/private/orders";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const { orderId } = await context.params;
    const order = await fetchAuthenticatedOrderDetail(orderId);
    if (!order) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Please sign in." } },
        { status: 401 }
      );
    }
    return NextResponse.json(order, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
