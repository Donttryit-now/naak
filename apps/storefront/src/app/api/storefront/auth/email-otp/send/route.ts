import { NextRequest, NextResponse } from "next/server";
import { sendCustomerEmailOtp } from "@silver/api-client";
import { createPublicApiConfig } from "@/lib/config/api";
import { bffErrorResponse } from "@/lib/server/auth/bff";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string };
    const res = await sendCustomerEmailOtp(
      createPublicApiConfig({ cache: "no-store" }),
      { email: String(body.email ?? "") }
    );
    return NextResponse.json(res.data, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
