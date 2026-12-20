import { NextRequest, NextResponse } from "next/server";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { createShipmentAuthorized } from "@/lib/server/dal/admin";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { orderId?: string };
    const orderId = typeof body?.orderId === "string" ? body.orderId.trim() : "";
    if (!orderId) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "orderId is required." } },
        { status: 400 }
      );
    }
    const created = await createShipmentAuthorized(orderId);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
