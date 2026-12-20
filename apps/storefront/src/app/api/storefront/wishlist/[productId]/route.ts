import { NextRequest, NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { removeAuthenticatedWishlistItem } from "@/lib/server/dal/private/wishlist";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ productId: string }> }
) {
  try {
    const { productId } = await context.params;
    const res = await removeAuthenticatedWishlistItem(productId);
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
