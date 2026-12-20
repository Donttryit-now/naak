import { NextRequest, NextResponse } from "next/server";
import type { AttachProductMediaRequest } from "@silver/api-contracts";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { attachProductMediaAuthorized } from "@/lib/server/dal/admin";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ productId: string }> }
) {
  try {
    const { productId } = await context.params;
    const body = (await req.json()) as AttachProductMediaRequest;
    const updated = await attachProductMediaAuthorized(productId, body);
    return NextResponse.json(updated, { status: 201 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
