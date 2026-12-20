import { NextRequest, NextResponse } from "next/server";
import { getAdminApiBaseUrl } from "../../config/api";
import { adminBffErrorResponse } from "./bff";
import { verifySession } from "./session";

export async function adminApiProxy(
  req: NextRequest,
  upstreamPath: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    includeIdempotencyKey?: boolean;
  } = {}
): Promise<NextResponse> {
  try {
    const session = await verifySession();
    if (!session) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Staff login required." } },
        { status: 401 }
      );
    }

    const method = options.method ?? (req.method as "GET" | "POST" | "PUT" | "PATCH" | "DELETE");
    const headers: Record<string, string> = {
      Authorization: `Bearer ${session.accessToken}`,
      "X-Surface": "admin",
    };

    const incomingIdem = req.headers.get("idempotency-key");
    if (options.includeIdempotencyKey) {
      headers["Idempotency-Key"] =
        incomingIdem && incomingIdem.trim().length >= 8
          ? incomingIdem.trim()
          : crypto.randomUUID();
    }

    let bodyText: string | undefined;
    if (method !== "GET" && method !== "DELETE") {
      headers["Content-Type"] = "application/json";
      if (options.body !== undefined) {
        bodyText = JSON.stringify(options.body);
      } else {
        const raw = await req.text();
        bodyText = raw.length > 0 ? raw : "{}";
      }
    }

    const upstream = await fetch(`${getAdminApiBaseUrl()}${upstreamPath}`, {
      method,
      headers,
      body: bodyText,
      cache: "no-store",
    });

    const text = await upstream.text();
    let json: unknown = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { error: { code: "UPSTREAM_ERROR", message: text.slice(0, 200) } };
    }
    return NextResponse.json(json, { status: upstream.status });
  } catch (error) {
    return adminBffErrorResponse(error);
  }
}
