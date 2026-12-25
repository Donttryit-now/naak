import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ categoryId: string }> }
) {
  const { categoryId } = await ctx.params;
  return adminApiProxy(req, `/v1/admin/catalogue/categories/${encodeURIComponent(categoryId)}`, {
    method: "PATCH",
  });
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ categoryId: string }> }
) {
  const { categoryId } = await ctx.params;
  return adminApiProxy(req, `/v1/admin/catalogue/categories/${encodeURIComponent(categoryId)}`, {
    method: "DELETE",
  });
}
