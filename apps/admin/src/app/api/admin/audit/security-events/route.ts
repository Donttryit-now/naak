import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function GET(req: NextRequest) {
  const severity = req.nextUrl.searchParams.get("severity")?.trim().toUpperCase();
  const suffix = severity ? `?severity=${encodeURIComponent(severity)}` : "";
  return adminApiProxy(req, `/v1/admin/audit/security-events${suffix}`, {
    method: "GET",
  });
}
