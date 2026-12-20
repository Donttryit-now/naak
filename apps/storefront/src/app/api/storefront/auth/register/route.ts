import { NextRequest, NextResponse } from "next/server";
import { registerCustomerWithEmail } from "@silver/api-client";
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
      password?: string;
      fullName?: string;
      phone?: string;
    };
    const guestCartToken = await getGuestCartToken();

    const payload: {
      email: string;
      password: string;
      fullName: string;
      phone?: string;
      guestCartToken?: string;
    } = {
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
      fullName: String(body.fullName ?? ""),
    };
    if (body.phone?.trim()) payload.phone = body.phone.trim();
    if (guestCartToken) payload.guestCartToken = guestCartToken;

    const res = await registerCustomerWithEmail(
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
      { status: 201 }
    );
  } catch (error) {
    return bffErrorResponse(error);
  }
}
