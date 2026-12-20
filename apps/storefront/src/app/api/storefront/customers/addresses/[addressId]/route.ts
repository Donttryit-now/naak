import { NextRequest, NextResponse } from "next/server";
import type { CustomerAddressUpdateRequest } from "@silver/api-contracts";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import {
  deleteAuthenticatedAddress,
  updateAuthenticatedAddress,
} from "@/lib/server/dal/private/customer";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ addressId: string }> }
) {
  try {
    const { addressId } = await context.params;
    const body = (await req.json()) as CustomerAddressUpdateRequest;
    const updated = await updateAuthenticatedAddress(addressId, body);
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ addressId: string }> }
) {
  try {
    const { addressId } = await context.params;
    const res = await deleteAuthenticatedAddress(addressId);
    return NextResponse.json(res, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
