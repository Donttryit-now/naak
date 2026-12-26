import { NextRequest, NextResponse } from "next/server";
import { createPublicApiConfig } from "@/lib/config/api";
import { bffErrorResponse } from "@/lib/server/auth/bff";
import { verifySession } from "@/lib/server/auth/session";

export async function GET(req: NextRequest) {
  try {
    const session = await verifySession();
    if (!session) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Please sign in." } },
        { status: 401 }
      );
    }
    const limit = req.nextUrl.searchParams.get("limit") ?? "20";
    const cursor = req.nextUrl.searchParams.get("cursor");
    const qs = new URLSearchParams({ limit });
    if (cursor) qs.set("cursor", cursor);
    const cfg = createPublicApiConfig({
      accessToken: session.accessToken,
      cache: "no-store",
    });
    const f = cfg.fetchImpl ?? fetch;
    const upstream = await f(`${cfg.baseUrl}/v1/returns?${qs.toString()}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        "X-Surface": "storefront",
      },
      cache: "no-store",
    });
    const data = (await upstream.json().catch(() => ({}))) as unknown;
    return NextResponse.json(data, { status: upstream.status });
  } catch (error) {
    return bffErrorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await verifySession();
    if (!session) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Please sign in." } },
        { status: 401 }
      );
    }
    const bodyText = await req.text();
    const cfg = createPublicApiConfig({
      accessToken: session.accessToken,
      cache: "no-store",
    });
    const f = cfg.fetchImpl ?? fetch;
    const upstream = await f(`${cfg.baseUrl}/v1/returns`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.accessToken}`,
        "X-Surface": "storefront",
      },
      body: bodyText || "{}",
      cache: "no-store",
    });
    const data = (await upstream.json().catch(() => ({}))) as unknown;
    return NextResponse.json(data, { status: upstream.status });
  } catch (error) {
    return bffErrorResponse(error);
  }
}
