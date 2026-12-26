import { buildLlmsFullTxt } from "../../lib/server/llms-content";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const body = await buildLlmsFullTxt();
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control":
        "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
