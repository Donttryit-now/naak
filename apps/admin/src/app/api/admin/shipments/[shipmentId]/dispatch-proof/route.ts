import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ shipmentId: string }> }
) {
  const { shipmentId } = await ctx.params;
  return adminApiProxy(
    req,
    `/v1/shipping/shipments/${encodeURIComponent(shipmentId)}/dispatch-proof`,
    { method: "PATCH" }
  );
}
