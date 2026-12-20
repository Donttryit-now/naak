import { NextRequest, NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { setGuestCartTokenCookie } from "@/lib/server/auth/session";
import { fetchActiveCart, patchCartMeta } from "@/lib/server/dal/private/cart";

export async function GET() {
  try {
    const { cart, guestCartToken } = await fetchActiveCart();
    if (guestCartToken) {
      await setGuestCartTokenCookie(guestCartToken);
    }
    return NextResponse.json(cart, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      pincode?: string | null;
      couponCode?: string | null;
    };
    const payload: {
      pincode?: string | null;
      couponCode?: string | null;
    } = {};
    if (body.pincode !== undefined) payload.pincode = body.pincode;
    if (body.couponCode !== undefined) payload.couponCode = body.couponCode;

    const { cart, guestCartToken } = await patchCartMeta(payload);
    if (guestCartToken) {
      await setGuestCartTokenCookie(guestCartToken);
    }
    return NextResponse.json(cart, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
