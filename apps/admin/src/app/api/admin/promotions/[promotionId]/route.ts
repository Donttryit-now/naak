import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ promotionId: string }> }
) {
  const { promotionId } = await ctx.params;
  return adminApiProxy(
    req,
    `/v1/admin/promotions/${encodeURIComponent(promotionId)}`,
    { method: "PATCH" }
  );
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ promotionId: string }> }
) {
  const { promotionId } = await ctx.params;
  return adminApiProxy(
    req,
    `/v1/admin/promotions/${encodeURIComponent(promotionId)}`,
    { method: "DELETE" }
  );
}
