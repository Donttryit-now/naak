import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import {
  CmsBlocksQuerySchema,
  CmsContentBlockDtoSchema,
  CmsContentBlockListResponseSchema
} from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { createRequestCoreDb } from "../../db/core-client";
import { appendAuditLog } from "../../lib/audit-chain";
import { purgeEdgeAndNotifyStorefront, resolveWithEdgeSwr } from "../../lib/edge-cache";
import { AppError } from "../../lib/errors";
import { errRes, jsonRes } from "../../lib/openapi-helpers";
import { requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import {
  getStorefrontContentBlockBySlug,
  getStorefrontContentBlocks
} from "./service";

export const listContentBlocksRoute = createRoute({
  method: "get",
  path: "/v1/content/blocks",
  tags: ["Content"],
  summary: "List CMS blocks",
  request: { query: CmsBlocksQuerySchema },
  responses: {
    200: jsonRes(CmsContentBlockListResponseSchema),
    400: errRes()
  }
});

export const getContentBlockBySlugRoute = createRoute({
  method: "get",
  path: "/v1/content/blocks/{slug}",
  tags: ["Content"],
  summary: "Get CMS block",
  request: {
    params: z.strictObject({ slug: z.string().min(1).max(160) })
  },
  responses: {
    200: jsonRes(CmsContentBlockDtoSchema),
    404: errRes()
  }
});

export function registerContentRoutes(app: OpenAPIHono<AppEnv>): void {
  app.openapi(listContentBlocksRoute, async (c) => {
    const query = c.req.valid("query");
    const data = await resolveWithEdgeSwr(
      c,
      { namespace: "content", ttlSeconds: 60, swrSeconds: 300 },
      async () => {
        const db = createRequestCoreDb(c);
        const payload = await getStorefrontContentBlocks(db, query);
        return validateResponseContract(
          c,
          CmsContentBlockListResponseSchema,
          payload
        );
      }
    );
    return c.json(data, 200);
  });

  app.openapi(getContentBlockBySlugRoute, async (c) => {
    const { slug } = c.req.valid("param");
    const data = await resolveWithEdgeSwr(
      c,
      { namespace: "content", ttlSeconds: 60, swrSeconds: 300 },
      async () => {
        const db = createRequestCoreDb(c);
        const block = await getStorefrontContentBlockBySlug(db, slug);
        return validateResponseContract(c, CmsContentBlockDtoSchema, block);
      }
    );
    return c.json(data, 200);
  });

  // ---- Admin CMS Content Blocks Editor ----
  app.use(
    "/v1/admin/content/*",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER"] })
  );

  app.get("/v1/admin/content/blocks", async (c) => {
    const rows = await c.env.DB_CORE.prepare(
      `SELECT id, slug, section_type, title, payload_json, is_published, updated_at_ms
       FROM cms_content_blocks ORDER BY slug ASC`
    ).all<Record<string, unknown>>();
    return c.json({
      items: rows.results.map((r) => {
        let payload: Record<string, unknown> = {};
        try {
          const parsed: unknown = JSON.parse(String(r.payload_json));
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            payload = parsed as Record<string, unknown>;
          }
        } catch {
          payload = {};
        }
        return {
          id: r.id,
          slug: r.slug,
          sectionType: r.section_type,
          title: r.title,
          payload,
          isPublished: r.is_published === 1,
          updatedAt: new Date(Number(r.updated_at_ms)).toISOString()
        };
      })
    }, 200);
  });

  const UpsertCmsSchema = z.strictObject({
    sectionType: z.enum(["HERO_BANNER", "PURITY_GUIDE", "POLICY_PAGE", "ANNOUNCEMENT_BAR", "EDITORIAL_STORY"]),
    title: z.string().min(1).max(200),
    payload: z.record(z.string(), z.unknown()),
    isPublished: z.boolean().default(true)
  });

  app.put("/v1/admin/content/blocks/:slug", async (c) => {
    const staff = c.get("authStaff")!;
    const slug = c.req.param("slug");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new AppError(400, "VALIDATION_ERROR", "Invalid content block slug");
    }
    const body = UpsertCmsSchema.parse(await c.req.json());
    const id = `cms_${slug.replace(/-/g, "_")}`;
    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `INSERT INTO cms_content_blocks (id, slug, section_type, title, payload_json, is_published, updated_at_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(slug) DO UPDATE SET
         section_type = excluded.section_type,
         title = excluded.title,
         payload_json = excluded.payload_json,
         is_published = excluded.is_published,
         updated_at_ms = excluded.updated_at_ms`
    ).bind(id, slug, body.sectionType, body.title, JSON.stringify(body.payload), body.isPublished ? 1 : 0, nowMs).run();

    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF",
      actorId: staff.staffId,
      action: "CMS_BLOCK_UPDATED",
      entityType: "cms_content_blocks",
      entityId: slug,
      after: { slug, sectionType: body.sectionType, title: body.title, isPublished: body.isPublished },
      requestId: c.get("requestId"),
      nowMs
    });

    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      namespaces: ["content"],
      revalidate: { tags: ["content"], paths: ["/"] },
      nowMs
    });

    return c.json({
      id,
      slug,
      sectionType: body.sectionType,
      title: body.title,
      payload: body.payload,
      isPublished: body.isPublished,
      updatedAt: new Date(nowMs).toISOString()
    }, 200);
  });

  app.delete("/v1/admin/content/blocks/:slug", async (c) => {
    const staff = c.get("authStaff")!;
    const slug = c.req.param("slug");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new AppError(400, "VALIDATION_ERROR", "Invalid content block slug");
    }

    const existing = await c.env.DB_CORE.prepare(
      `SELECT id, slug, section_type, title FROM cms_content_blocks WHERE slug = ? LIMIT 1`
    )
      .bind(slug)
      .first<{ id: string; slug: string; section_type: string; title: string }>();

    if (!existing) {
      throw new AppError(404, "NOT_FOUND", "Content block was not found");
    }

    await c.env.DB_CORE.prepare(
      `DELETE FROM cms_content_blocks WHERE slug = ?`
    )
      .bind(slug)
      .run();

    const nowMs = Date.now();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF",
      actorId: staff.staffId,
      action: "CMS_BLOCK_DELETED",
      entityType: "cms_content_blocks",
      entityId: slug,
      before: {
        slug: existing.slug,
        sectionType: existing.section_type,
        title: existing.title
      },
      requestId: c.get("requestId"),
      nowMs
    });

    await purgeEdgeAndNotifyStorefront({
      env: c.env,
      namespaces: ["content"],
      revalidate: { tags: ["content"], paths: ["/"] },
      nowMs
    });

    return c.json({ deleted: true, slug }, 200);
  });
}
