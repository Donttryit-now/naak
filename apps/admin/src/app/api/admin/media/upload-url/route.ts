import { NextRequest, NextResponse } from "next/server";
import type { RequestMediaUploadUrl } from "@silver/api-contracts";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import { requestMediaUploadAuthorized } from "@/lib/server/dal/admin";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RequestMediaUploadUrl;
    const data = await requestMediaUploadAuthorized(body);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
