import { NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { fetchAuthenticatedAvailablePromotions } from "@/lib/server/dal/private/checkout";

export async function GET() {
  try {
    const data = await fetchAuthenticatedAvailablePromotions();
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
