import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ pieceId: string }> }
) {
  const { pieceId } = await ctx.params;
  return adminApiProxy(
    req,
    `/v1/admin/inventory/pieces/${encodeURIComponent(pieceId)}`,
    { method: "PATCH" }
  );
}
