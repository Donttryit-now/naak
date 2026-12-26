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

  const privatePaths = [
    "/admin",
    "/admin/",
    "/api/",
    "/v1/",
    "/account",
    "/checkout",
    "/cart",
    "/wishlist",
  ];

  const aiCrawlers = [
    "OAI-SearchBot",
    "GPTBot",
    "ChatGPT-User",
    "PerplexityBot",
    "ClaudeBot",
    "anthropic-ai",
    "Google-Extended",
    "Applebot-Extended",
  ];

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: privatePaths,
      },
      ...aiCrawlers.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: privatePaths,
      })),
    ],
    sitemap: "https://shrigaajanmaasilver.com/sitemap.xml",
    host: "https://shrigaajanmaasilver.com",
  };
}
