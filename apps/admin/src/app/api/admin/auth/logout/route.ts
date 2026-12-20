import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { staffLogout } from "@silver/api-client";
import { createAdminApiConfig } from "@/lib/config/api";
import {
  clearStaffSessionCookies,
  STAFF_ACCESS_COOKIE,
} from "@/lib/server/auth/session";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(STAFF_ACCESS_COOKIE)?.value;
    if (token) {
      await staffLogout(createAdminApiConfig({ accessToken: token })).catch(
        () => undefined
      );
    }
  } finally {
    await clearStaffSessionCookies();
  }
  return NextResponse.json({ loggedOut: true }, { status: 200 });
}
