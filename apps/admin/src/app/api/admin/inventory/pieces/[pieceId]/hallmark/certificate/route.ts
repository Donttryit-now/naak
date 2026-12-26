import { NextRequest, NextResponse } from "next/server";
import { adminServerFetch } from "@/lib/config/api";
import { verifySession } from "@/lib/server/auth/session";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ pieceId: string }> }
) {
  const session = await verifySession();
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Staff login required." } },
      { status: 401 }
    );
  }

  const { pieceId } = await ctx.params;
  const upstream = await adminServerFetch(
    `/v1/admin/inventory/pieces/${encodeURIComponent(pieceId)}/hallmark/certificate`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        "X-Surface": "admin",
      },
      cache: "no-store",
    }
  );

  if (!upstream.ok) {
    const text = await upstream.text();
    let json: unknown = {
      error: { code: "NOT_FOUND", message: "Certificate not available." },
    };
    try {
      if (text) json = JSON.parse(text);
    } catch {
      // Keep default error JSON
    }
    return NextResponse.json(json, { status: upstream.status });
  }

  const headers = new Headers();
  headers.set(
    "Content-Type",
    upstream.headers.get("content-type") ?? "application/octet-stream"
  );
  headers.set("Cache-Control", "private, no-store");
  headers.set("Content-Disposition", "inline");
  return new NextResponse(upstream.body, { status: 200, headers });
}
