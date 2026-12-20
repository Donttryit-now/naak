import { NextResponse } from "next/server";
import { logoutCustomer } from "@silver/api-client";
import { cookies } from "next/headers";
import { createPublicApiConfig } from "@/lib/config/api";
import {
  clearCustomerSessionCookies,
  CUSTOMER_ACCESS_COOKIE,
} from "@/lib/server/auth/session";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get(CUSTOMER_ACCESS_COOKIE)?.value;
    if (accessToken) {
      await logoutCustomer(
        createPublicApiConfig({ accessToken, cache: "no-store" })
      ).catch(() => undefined);
    }
  } finally {
    await clearCustomerSessionCookies();
  }
  return NextResponse.json({ loggedOut: true }, { status: 200 });
}
