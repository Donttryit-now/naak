import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ returnId: string }> }
) {
  const { returnId } = await ctx.params;
  return adminApiProxy(
    req,
    `/v1/admin/returns/${encodeURIComponent(returnId)}/receive-quarantine`,
    { method: "POST" }
  );
}
