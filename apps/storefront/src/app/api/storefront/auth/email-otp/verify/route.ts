import { NextRequest, NextResponse } from "next/server";
import { verifyCustomerEmailOtp } from "@silver/api-client";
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
      email?: string;
      challengeId?: string;
      otpCode?: string;
      fullName?: string;
    };
    const guestCartToken = await getGuestCartToken();

    const payload: {
      email: string;
      challengeId: string;
      otpCode: string;
      fullName?: string;
      guestCartToken?: string;
    } = {
      email: String(body.email ?? ""),
      challengeId: String(body.challengeId ?? ""),
      otpCode: String(body.otpCode ?? ""),
    };
    if (body.fullName?.trim()) payload.fullName = body.fullName.trim();
    if (guestCartToken) payload.guestCartToken = guestCartToken;

    const res = await verifyCustomerEmailOtp(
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
