import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ productId: string }> }
) {
  const { productId } = await ctx.params;
  return adminApiProxy(req, `/v1/admin/catalogue/products/${encodeURIComponent(productId)}`, {
    method: "PATCH",
  });
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ productId: string }> }
) {
  const { productId } = await ctx.params;
  return adminApiProxy(req, `/v1/admin/catalogue/products/${encodeURIComponent(productId)}`, {
    method: "DELETE",
  });
}
