import { NextRequest, NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { setGuestCartTokenCookie } from "@/lib/server/auth/session";
import {
  deleteCartLineItem,
  updateCartLineItem,
} from "@/lib/server/dal/private/cart";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const { itemId } = await context.params;
    const body = (await req.json()) as {
      quantity?: number;
      engravingText?: string | null;
      giftWrap?: boolean;
    };
    const payload: {
      quantity?: number;
      engravingText?: string | null;
      giftWrap?: boolean;
    } = {};
    if (body.quantity !== undefined) {
      payload.quantity = Math.max(1, Math.min(50, Math.floor(Number(body.quantity))));
    }
    if (body.engravingText !== undefined) payload.engravingText = body.engravingText;
    if (body.giftWrap !== undefined) payload.giftWrap = Boolean(body.giftWrap);

    const { cart, guestCartToken } = await updateCartLineItem(itemId, payload);
    if (guestCartToken) {
      await setGuestCartTokenCookie(guestCartToken);
    }
    return NextResponse.json(cart, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const { itemId } = await context.params;
    const { cart, guestCartToken } = await deleteCartLineItem(itemId);
    if (guestCartToken) {
      await setGuestCartTokenCookie(guestCartToken);
    }
    return NextResponse.json(cart, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
