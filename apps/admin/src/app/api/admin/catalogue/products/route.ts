import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function GET(req: NextRequest) {
  return adminApiProxy(req, "/v1/admin/catalogue/products", { method: "GET" });
}
