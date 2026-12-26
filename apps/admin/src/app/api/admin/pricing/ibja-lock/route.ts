import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function GET(req: NextRequest) {
  return adminApiProxy(req, "/v1/pricing/rates/current", { method: "GET" });
}

export async function POST(req: NextRequest) {
  return adminApiProxy(req, "/v1/admin/pricing/rates/ibja-lock", {
    method: "POST",
  });
}
