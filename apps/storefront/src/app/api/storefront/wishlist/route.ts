import { NextRequest, NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import {
  addAuthenticatedWishlistItem,
  fetchAuthenticatedWishlist,
} from "@/lib/server/dal/private/wishlist";

export async function GET() {
  try {
    const wishlist = await fetchAuthenticatedWishlist({ limit: 50 });
    if (!wishlist) {
      return NextResponse.json(
        { authenticated: false, items: [], nextCursor: null, hasMore: false },
        { status: 200 }
      );
    }
    return NextResponse.json(
      { authenticated: true, ...wishlist },
      { status: 200 }
    );
  } catch (error) {
    return bffErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { productId?: string };
    const productId = body.productId?.trim() ?? "";
    if (!productId) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "productId is required." } },
        { status: 400 }
      );
    }
    const item = await addAuthenticatedWishlistItem(productId);
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
