import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ anomalyId: string }> }
) {
  const { anomalyId } = await ctx.params;
  return adminApiProxy(
    req,
    `/v1/admin/pricing/anomalies/${encodeURIComponent(anomalyId)}/resolve`,
    { method: "POST" }
  );
}
