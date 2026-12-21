import openNextWorker, {
  BucketCachePurge,
  DOQueueHandler,
  DOShardedTagCache,
} from "./.open-next/worker.js";

export { BucketCachePurge, DOQueueHandler, DOShardedTagCache };

const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

function isNonIndexableHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return (
    host.endsWith(".workers.dev") ||
    host === "localhost" ||
    host === "127.0.0.1"
  );
}

function withNoIndex(response) {
  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  const body = NULL_BODY_STATUSES.has(response.status) ? null : response.body;
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Canonical apex redirect for production custom domain
    if (url.hostname.toLowerCase() === "www.shrigaajanmaasilver.com") {
      url.hostname = "shrigaajanmaasilver.com";
      return Response.redirect(url.toString(), 301);
    }

    // Admin Console served under /admin via private Service Binding
    if (
      (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) &&
      env.ADMIN_SERVICE &&
      typeof env.ADMIN_SERVICE.fetch === "function"
    ) {
      const forwarded = new Request(request, { redirect: "manual" });
      const adminRes = await env.ADMIN_SERVICE.fetch(forwarded);
      return withNoIndex(adminRes);
    }

    // Backend API & R2 media served under /v1/* via private Service Binding
    if (
      (url.pathname === "/v1" || url.pathname.startsWith("/v1/")) &&
      env.API_SERVICE &&
      typeof env.API_SERVICE.fetch === "function"
    ) {
      const forwarded = new Request(request, { redirect: "manual" });
      const apiRes = await env.API_SERVICE.fetch(forwarded);
      return withNoIndex(apiRes);
    }

    const response = await openNextWorker.fetch(request, env, ctx);
    const shouldNoIndex =
      env.ALLOW_SEARCH_INDEXING !== "true" || isNonIndexableHost(url.hostname);

    return shouldNoIndex ? withNoIndex(response) : response;
  },
};
