import { NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { fetchAuthenticatedOrders } from "@/lib/server/dal/private/orders";

export async function GET() {
  try {
    const orders = await fetchAuthenticatedOrders({ limit: 50 });
    if (!orders) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Please sign in." } },
        { status: 401 }
      );
    }
    return NextResponse.json(orders, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
