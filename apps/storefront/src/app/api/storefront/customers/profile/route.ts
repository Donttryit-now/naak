import { NextRequest, NextResponse } from "next/server";
import type { CustomerUpdateProfileRequest } from "@silver/api-contracts";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import {
  getAuthenticatedCustomer,
  updateAuthenticatedCustomer,
} from "@/lib/server/dal/private/customer";

export async function GET() {
  try {
    const customer = await getAuthenticatedCustomer();
    if (!customer) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Please sign in." } },
        { status: 401 }
      );
    }
    return NextResponse.json(customer, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as CustomerUpdateProfileRequest;
    const updated = await updateAuthenticatedCustomer(body);
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
