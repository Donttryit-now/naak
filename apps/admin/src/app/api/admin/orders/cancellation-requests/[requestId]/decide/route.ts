import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ requestId: string }> }
) {
  const { requestId } = await ctx.params;
  return adminApiProxy(
    req,
    `/v1/admin/orders/cancellation-requests/${encodeURIComponent(requestId)}/decide`,
    { method: "POST" }
  );
}
