import { NextRequest, NextResponse } from "next/server";
import type { CustomerAddressCreateRequest } from "@silver/api-contracts";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import {
  createAuthenticatedAddress,
  fetchAuthenticatedAddresses,
} from "@/lib/server/dal/private/customer";

export async function GET() {
  try {
    const data = await fetchAuthenticatedAddresses();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CustomerAddressCreateRequest;
    const address = await createAuthenticatedAddress(body);
    return NextResponse.json(address, { status: 201 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
