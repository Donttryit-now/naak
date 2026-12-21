import type { MetadataRoute } from "next";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

function isNonIndexableHost(rawHost: string): boolean {
  const host = rawHost.toLowerCase().split(":")[0] ?? "";
  return (
    !host ||
    host.endsWith(".workers.dev") ||
    host === "localhost" ||
    host === "127.0.0.1"
  );
}

export default async function robots(): Promise<MetadataRoute.Robots> {
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "";
  const allowIndexing =
    process.env.ALLOW_SEARCH_INDEXING === "true" && !isNonIndexableHost(host);

  if (!allowIndexing) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/admin/",
        "/api/",
        "/v1/",
        "/account",
        "/checkout",
        "/cart",
        "/wishlist",
      ],
    },
  };
}
