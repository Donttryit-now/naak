import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await ctx.params;
  return adminApiProxy(req, `/v1/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
  });
}
