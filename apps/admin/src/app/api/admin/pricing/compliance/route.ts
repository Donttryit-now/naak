import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function GET(req: NextRequest) {
  return adminApiProxy(req, "/v1/admin/pricing/compliance", { method: "GET" });
}

export async function PATCH(req: NextRequest) {
  return adminApiProxy(req, "/v1/admin/pricing/compliance", { method: "PATCH" });
}
