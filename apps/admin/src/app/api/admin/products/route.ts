import { NextRequest, NextResponse } from "next/server";
import type { CreateAdminProductRequest } from "@silver/api-contracts";
import { adminBffErrorResponse } from "@/lib/server/auth/bff";
import {
  createProductAuthorized,
  fetchAdminCatalogueData,
} from "@/lib/server/dal/admin";

export async function GET() {
  try {
    const data = await fetchAdminCatalogueData();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CreateAdminProductRequest;
    const created = await createProductAuthorized(body);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
