import { NextRequest, NextResponse } from "next/server";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { fetchPincodeServiceability } from "@/lib/server/dal/public/shipping";

export async function GET(req: NextRequest) {
  try {
    const pincode = req.nextUrl.searchParams.get("pincode")?.trim() ?? "";
    const cartValueMinor = Number(
      req.nextUrl.searchParams.get("cartValueMinor") ?? "0"
    );
    const data = await fetchPincodeServiceability({
      pincode,
      cartValueMinor: Number.isFinite(cartValueMinor)
        ? Math.max(0, Math.floor(cartValueMinor))
        : 0,
    });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
