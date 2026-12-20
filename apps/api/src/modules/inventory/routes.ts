import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import {
  AdminTaggedPieceDtoSchema,
  HallmarkRecordInputSchema,
  InventoryBalanceDtoSchema,
  ProductAvailabilityQuerySchema,
  ProductAvailabilityResponseSchema,
  RegisterTaggedPieceRequestSchema,
  SetInventoryBalanceRequestSchema
} from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { createRequestCoreDb } from "../../db/core-client";
import { resolveWithEdgeSwr } from "../../lib/edge-cache";
import { AppError } from "../../lib/errors";
import { errRes, jsonBody, jsonRes } from "../../lib/openapi-helpers";
import { requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import {
  attachPieceHallmarkRecord,
  registerAdminTaggedPiece,
  setAdminInventoryBalance
} from "./admin.service";
import { getProductAvailabilityBySlug } from "./service";

export const getProductAvailabilityRoute = createRoute({
  method: "get",
  path: "/v1/inventory/availability",
  tags: ["Inventory"],
  summary: "Get stock availability",
  request: { query: ProductAvailabilityQuerySchema },
  responses: {
    200: jsonRes(ProductAvailabilityResponseSchema),
    400: errRes(),
    404: errRes(),
    503: errRes()
  }
});

export function registerInventoryRoutes(app: OpenAPIHono<AppEnv>): void {
  app.openapi(getProductAvailabilityRoute, async (c) => {
    const { productSlug } = c.req.valid("query");
    const data = await resolveWithEdgeSwr(
      c,
      { namespace: "catalogue", ttlSeconds: 15, swrSeconds: 45 },
      async () => {
        const db = createRequestCoreDb(c);
        const availability = await getProductAvailabilityBySlug(
          db,
          productSlug,
          Date.now()
        );
        return validateResponseContract(
          c,
          ProductAvailabilityResponseSchema,
          availability
        );
      }
    );
    return c.json(data, 200);
  });

  // ---- GATE-06 Admin Inventory Balances, Barcoded Pieces & BIS Hallmarks ----
  const setBalanceRoute = createRoute({
    method: "post",
    path: "/v1/admin/inventory/balances",
    tags: ["Admin Inventory & Hallmarks"],
    summary: "Set inventory balance",
    request: { body: jsonBody(SetInventoryBalanceRequestSchema) },
    responses: {
      200: jsonRes(InventoryBalanceDtoSchema),
      401: errRes(),
      403: errRes(),
      404: errRes()
    }
  });

  const registerPieceRoute = createRoute({
    method: "post",
    path: "/v1/admin/inventory/pieces",
    tags: ["Admin Inventory & Hallmarks"],
    summary: "Register tagged piece",
    request: { body: jsonBody(RegisterTaggedPieceRequestSchema) },
    responses: {
      201: jsonRes(AdminTaggedPieceDtoSchema),
      400: errRes(),
      401: errRes(),
      403: errRes(),
      404: errRes(),
      409: errRes(),
      422: errRes()
    }
  });

  const attachHallmarkRoute = createRoute({
    method: "post",
    path: "/v1/admin/inventory/pieces/{pieceId}/hallmark",
    tags: ["Admin Inventory & Hallmarks"],
    summary: "Attach piece hallmark",
    request: {
      params: z.strictObject({ pieceId: z.string().min(1).max(96) }),
      body: jsonBody(HallmarkRecordInputSchema)
    },
    responses: {
      201: jsonRes(AdminTaggedPieceDtoSchema),
      401: errRes(),
      403: errRes(),
      404: errRes(),
      409: errRes()
    }
  });

  app.use(
    "/v1/admin/inventory/overview",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER", "AUDITOR"]
    })
  );

  app.get("/v1/admin/inventory/overview", async (c) => {
    const [balRes, pieceRes, storesRes, varRes] = await Promise.all([
      c.env.DB_CORE.prepare(
        `SELECT ib.id, ib.variant_id, ib.store_id, ib.available_qty, ib.reserved_qty,
                ib.quarantine_qty, pv.sku_code, pv.title AS variant_title, pv.size_label,
                p.title AS product_title, p.purity, p.inventory_mode, s.code AS store_code,
                s.name AS store_name
         FROM inventory_balances ib
         JOIN product_variants pv ON pv.id = ib.variant_id
         JOIN products p ON p.id = pv.product_id
         JOIN stores s ON s.id = ib.store_id
         ORDER BY p.title ASC, s.name ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT pc.id, pc.barcode_tag, pc.product_id, pc.variant_id, pc.store_id, pc.purity,
                pc.gross_weight_mg, pc.less_weight_mg, pc.net_weight_mg, pc.warehouse_bin_code,
                pc.status, p.title AS product_title, pv.sku_code, s.name AS store_name,
                hr.huid_code, hr.bis_assay_centre_name, hr.bis_licence_no, hr.certified_purity,
                hr.hallmarked_at_ms
         FROM pieces pc
         JOIN products p ON p.id = pc.product_id
         JOIN product_variants pv ON pv.id = pc.variant_id
         JOIN stores s ON s.id = pc.store_id
         LEFT JOIN hallmark_records hr ON hr.piece_id = pc.id
         ORDER BY pc.created_at_ms DESC LIMIT 100`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, code, name, is_online_warehouse, is_pos_enabled, is_active FROM stores ORDER BY name ASC`
      ).all<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT pv.id, pv.product_id, pv.sku_code, pv.title, pv.size_label, p.title AS product_title, p.purity
         FROM product_variants pv JOIN products p ON p.id = pv.product_id
         ORDER BY p.title ASC, pv.sort_order ASC`
      ).all<Record<string, unknown>>()
    ]);
    return c.json({
      balances: balRes.results,
      pieces: pieceRes.results,
      stores: storesRes.results,
      variants: varRes.results
    }, 200);
  });

  app.use(
    "/v1/admin/inventory/balances",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER"]
    })
  );
  app.on(
    "POST",
    "/v1/admin/inventory/pieces",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER", "STORE_MANAGER"]
    })
  );
  app.use(
    "/v1/admin/inventory/pieces/:pieceId/hallmark",
    requireStaff({
      allowedRoles: ["OWNER", "ADMIN", "CATALOGUE_MANAGER"]
    })
  );

  app.openapi(setBalanceRoute, async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const body = c.req.valid("json");
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const updated = await setAdminInventoryBalance({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, InventoryBalanceDtoSchema, updated),
      200
    );
  });

  app.openapi(registerPieceRoute, async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const body = c.req.valid("json");
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const registered = await registerAdminTaggedPiece({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, AdminTaggedPieceDtoSchema, registered),
      201
    );
  });

  app.openapi(attachHallmarkRoute, async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const { pieceId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = createRequestCoreDb(c);
    let execCtx: Pick<ExecutionContext, "waitUntil"> | undefined;
    try {
      execCtx = c.executionCtx;
    } catch {
      execCtx = undefined;
    }
    const updated = await attachPieceHallmarkRecord({
      env: c.env,
      db,
      executionCtx: execCtx,
      staff,
      pieceId,
      input: body,
      requestId: c.get("requestId")
    });
    return c.json(
      validateResponseContract(c, AdminTaggedPieceDtoSchema, updated),
      201
    );
  });
}
