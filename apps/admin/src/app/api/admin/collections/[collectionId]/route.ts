import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ collectionId: string }> }
) {
  const { collectionId } = await ctx.params;
  return adminApiProxy(req, `/v1/admin/catalogue/collections/${encodeURIComponent(collectionId)}`, {
    method: "PATCH",
  });
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ collectionId: string }> }
) {
  const { collectionId } = await ctx.params;
  return adminApiProxy(req, `/v1/admin/catalogue/collections/${encodeURIComponent(collectionId)}`, {
    method: "DELETE",
  });
}
