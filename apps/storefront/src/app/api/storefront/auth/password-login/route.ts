import { NextRequest, NextResponse } from "next/server";
import { loginCustomerWithPassword } from "@silver/api-client";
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
      identifier?: string;
      password?: string;
    };
    const guestCartToken = await getGuestCartToken();

    const payload: {
      identifier: string;
      password: string;
      guestCartToken?: string;
    } = {
      identifier: String(body.identifier ?? ""),
      password: String(body.password ?? ""),
    };
    if (guestCartToken) payload.guestCartToken = guestCartToken;

    const res = await loginCustomerWithPassword(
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
