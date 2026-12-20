import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ staffId: string }> }
) {
  const { staffId } = await ctx.params;
  return adminApiProxy(
    req,
    `/v1/admin/staff/${encodeURIComponent(staffId)}`,
    { method: "PATCH" }
  );
}
