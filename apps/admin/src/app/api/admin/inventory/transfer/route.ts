import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function POST(req: NextRequest) {
  return adminApiProxy(req, "/v1/admin/inventory/transfer", { method: "POST" });
}
