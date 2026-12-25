import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function PUT(
  req: NextRequest,
  ctx: { params: Promise<{ slug: string }> }
) {
  const { slug } = await ctx.params;
  return adminApiProxy(req, `/v1/admin/content/blocks/${encodeURIComponent(slug)}`, {
    method: "PUT",
  });
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ slug: string }> }
) {
  const { slug } = await ctx.params;
  return adminApiProxy(req, `/v1/admin/content/blocks/${encodeURIComponent(slug)}`, {
    method: "DELETE",
  });
}
