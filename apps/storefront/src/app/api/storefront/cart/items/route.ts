import { NextRequest, NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { setGuestCartTokenCookie } from "@/lib/server/auth/session";
import { addCartLineItem } from "@/lib/server/dal/private/cart";
import { fetchPublicProductBySlug } from "@/lib/server/dal/public/catalogue";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      variantId?: string;
      slug?: string;
      pieceId?: string;
      quantity?: number;
      engravingText?: string;
      giftWrap?: boolean;
    };

    let variantId = body.variantId?.trim() || "";
    if (!variantId && body.slug?.trim()) {
      const detail = await fetchPublicProductBySlug(body.slug.trim());
      variantId = detail.variants[0]?.id ?? "";
    }

    if (!variantId) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "No purchasable variant found for this product.",
          },
        },
        { status: 400 }
      );
    }

    const payload: {
      variantId: string;
      pieceId?: string;
      quantity: number;
      engravingText?: string;
      giftWrap: boolean;
    } = {
      variantId,
      quantity: Math.max(1, Math.min(50, Math.floor(Number(body.quantity ?? 1)))),
      giftWrap: Boolean(body.giftWrap ?? false),
    };
    if (body.pieceId?.trim()) payload.pieceId = body.pieceId.trim();
    if (body.engravingText?.trim()) payload.engravingText = body.engravingText.trim();

    const { cart, guestCartToken } = await addCartLineItem(payload);
    if (guestCartToken) {
      await setGuestCartTokenCookie(guestCartToken);
    }
    return NextResponse.json(cart, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
