import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function GET(req: NextRequest) {
  return adminApiProxy(req, "/v1/admin/system/flags", { method: "GET" });
}

export async function PATCH(req: NextRequest) {
  return adminApiProxy(req, "/v1/admin/system/flags", { method: "PATCH" });
}
