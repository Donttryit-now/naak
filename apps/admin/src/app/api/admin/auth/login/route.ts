import { NextRequest, NextResponse } from "next/server";
import { staffLogin } from "@silver/api-client";
import { createAdminApiConfig } from "@/lib/config/api";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { setStaffSessionCookies } from "@/lib/server/auth/session";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const res = await staffLogin(createAdminApiConfig(), {
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
    });
    await setStaffSessionCookies(res.data);
    return NextResponse.json({ staff: res.data.staff }, { status: 200 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
