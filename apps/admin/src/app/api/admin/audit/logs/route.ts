import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

const ALLOWED_PARAMS = [
  "limit",
  "cursor",
  "entityType",
  "entityId",
  "action",
  "actorType",
] as const;

export async function GET(req: NextRequest) {
  const qs = new URLSearchParams();
  for (const key of ALLOWED_PARAMS) {
    const val = req.nextUrl.searchParams.get(key)?.trim();
    if (val) {
      qs.set(key, val);
    }
  }
  const suffix = qs.toString();
  return adminApiProxy(
    req,
    `/v1/admin/audit/logs${suffix ? `?${suffix}` : ""}`,
    { method: "GET" }
  );
}
