import { NextRequest, NextResponse } from "next/server";
import { sendCustomerOtp } from "@silver/api-client";
import { createPublicApiConfig } from "@/lib/config/api";
import { bffErrorResponse } from "@/lib/server/auth/bff";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { phone?: string };
    const res = await sendCustomerOtp(
      createPublicApiConfig({ cache: "no-store" }),
      { phone: String(body.phone ?? "") }
    );
    return NextResponse.json(res.data, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
