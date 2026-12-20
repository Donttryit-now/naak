import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ shipmentId: string }> }
) {
  const { shipmentId } = await ctx.params;
  return adminApiProxy(
    req,
    `/v1/shipping/shipments/${encodeURIComponent(shipmentId)}/manifest`,
    { method: "POST" }
  );
}
