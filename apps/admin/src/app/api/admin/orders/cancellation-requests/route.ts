import { NextRequest } from "next/server";
import { adminApiProxy } from "@/lib/server/auth/proxy";

export async function GET(req: NextRequest) {
  const status = req.nextUrl.searchParams.get("status")?.trim().toUpperCase();
  const suffix = status ? `?status=${encodeURIComponent(status)}` : "";
  return adminApiProxy(
    req,
    `/v1/admin/orders/cancellation-requests${suffix}`,
    { method: "GET" }
  );
}
