import { NextRequest, NextResponse } from "next/server";
import { verifyCustomerOtp } from "@silver/api-client";
import { createPublicApiConfig } from "@/lib/config/api";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import {
  clearGuestCartTokenCookie,
  getGuestCartToken,
  setCustomerSessionCookies,
} from "@/lib/server/auth/session";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      phone?: string;
      challengeId?: string;
      otpCode?: string;
      fullName?: string;
      email?: string;
    };
    const guestCartToken = await getGuestCartToken();

    const payload: {
      phone: string;
      challengeId: string;
      otpCode: string;
      fullName?: string;
      email?: string;
      guestCartToken?: string;
    } = {
      phone: String(body.phone ?? ""),
      challengeId: String(body.challengeId ?? ""),
      otpCode: String(body.otpCode ?? ""),
    };
    if (body.fullName?.trim()) payload.fullName = body.fullName.trim();
    if (body.email?.trim()) payload.email = body.email.trim();
    if (guestCartToken) payload.guestCartToken = guestCartToken;

    const res = await verifyCustomerOtp(
      createPublicApiConfig({ cache: "no-store" }),
      payload
    );

    await setCustomerSessionCookies(res.data);
    if (guestCartToken && res.data.cartMerge.merged) {
      await clearGuestCartTokenCookie();
    }

    return NextResponse.json(
      {
        customer: res.data.customer,
        isNewCustomer: res.data.isNewCustomer,
        cartMerge: res.data.cartMerge,
      },
      { status: 200 }
    );
  } catch (error) {
    return bffErrorResponse(error);
  }
}
