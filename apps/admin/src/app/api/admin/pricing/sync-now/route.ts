import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function POST(req: NextRequest) {
  return adminApiProxy(req, "/v1/admin/pricing/rates/sync-now", {
    method: "POST",
  });
}
