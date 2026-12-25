import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ storeId: string }> }
) {
  const { storeId } = await ctx.params;
  return adminApiProxy(
    req,
    `/v1/admin/stores/${encodeURIComponent(storeId)}`,
    { method: "PATCH" }
  );
}
