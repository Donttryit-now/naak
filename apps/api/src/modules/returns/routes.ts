import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import {
  CreateReturnRequestSchema,
  QcDecisionRequestSchema,
  ReceiveQuarantineRequestSchema,
  ReturnItemSchema,
  ReturnListResponseSchema
} from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { errRes, jsonBody, jsonRes } from "../../lib/openapi-helpers";
import { requireCustomer, requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import {
  decideReturnQc,
  decideReturnRequest,
  listCustomerReturns,
  receiveReturnIntoQuarantine,
  requestReturn
} from "./service";

const ReturnParamSchema = z.strictObject({ returnId: z.string().min(1) });
const ListReturnsQuerySchema = z.strictObject({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const customerCreateReturnRoute = createRoute({
  method: "post",
  path: "/v1/returns",
  tags: ["Returns"],
  summary: "Create return",
  request: { body: jsonBody(CreateReturnRequestSchema) },
  responses: {
    201: jsonRes(ReturnItemSchema),
    401: errRes(),
    404: errRes(),
    422: errRes()
  }
});

export const customerListReturnsRoute = createRoute({
  method: "get",
  path: "/v1/returns",
  tags: ["Returns"],
  summary: "List returns",
  request: { query: ListReturnsQuerySchema },
  responses: {
    200: jsonRes(ReturnListResponseSchema),
    401: errRes()
  }
});

export const adminCreateReturnRoute = createRoute({
  method: "post",
  path: "/v1/admin/returns",
  tags: ["Admin", "Returns"],
  summary: "Staff create return",
  request: { body: jsonBody(CreateReturnRequestSchema) },
  responses: {
    201: jsonRes(ReturnItemSchema),
    401: errRes(),
    403: errRes()
  }
});

export const adminReceiveQuarantineRoute = createRoute({
  method: "post",
  path: "/v1/admin/returns/{returnId}/receive-quarantine",
  tags: ["Admin", "Returns"],
  summary: "Receive return quarantine",
  request: {
    params: ReturnParamSchema,
    body: jsonBody(ReceiveQuarantineRequestSchema)
  },
  responses: {
    200: jsonRes(ReturnItemSchema),
    422: errRes()
  }
});

export const adminQcDecisionRoute = createRoute({
  method: "post",
  path: "/v1/admin/returns/{returnId}/qc",
  tags: ["Admin", "Returns"],
  summary: "Record QC decision",
  request: {
    params: ReturnParamSchema,
    body: jsonBody(QcDecisionRequestSchema)
  },
  responses: {
    200: jsonRes(ReturnItemSchema),
    409: errRes()
  }
});

export function registerReturnRoutes(app: OpenAPIHono<AppEnv>): void {
  app.use("/v1/returns", requireCustomer());
  app.use(
    "/v1/admin/returns",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN", "STORE_MANAGER", "CASHIER", "AUDITOR"] })
  );

  app.get("/v1/admin/returns", async (c) => {
    c.header("Cache-Control", "no-store");
    const rows = await c.env.DB_CORE.prepare(
      `SELECT r.id, r.order_id, r.order_line_id, o.order_number, o.gst_invoice_number,
              ol.title_snapshot AS item_title, ol.line_total_paise,
              r.return_channel, r.receiving_store_id, r.quantity, r.reason_code,
              r.customer_note, r.approval_status, r.admin_message,
              r.approved_by_staff_id, r.approved_at_ms,
              r.quarantine_status AS status,
              r.unboxing_media_r2_key AS unboxing_video_r2_key,
              r.inspected_gross_weight_mg,
              r.inspected_by_staff_id AS qc_by_staff_id,
              rf.id AS refund_id, rf.status AS refund_status,
              rf.credit_note_number, rf.amount_paise AS refund_amount_paise,
              r.created_at_ms, r.updated_at_ms
       FROM returns r
       LEFT JOIN orders o ON o.id = r.order_id
       LEFT JOIN order_lines ol ON ol.id = r.order_line_id
       LEFT JOIN refunds rf ON rf.return_id = r.id
       ORDER BY r.created_at_ms DESC LIMIT 100`
    ).all<Record<string, unknown>>();
    return c.json({ items: rows.results }, 200);
  });

  const ReturnDecisionSchema = z.strictObject({
    decision: z.enum(["APPROVE", "REJECT"]),
    adminMessage: z.string().trim().max(500).optional()
  });

  app.use(
    "/v1/admin/returns/:returnId/decide",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN", "STORE_MANAGER"] })
  );

  app.post("/v1/admin/returns/:returnId/decide", async (c) => {
    const staff = c.get("authStaff")!;
    const returnId = c.req.param("returnId");
    const body = ReturnDecisionSchema.parse(await c.req.json());
    const out = await decideReturnRequest({
      env: c.env,
      staffId: staff.staffId,
      returnId,
      decision: body.decision,
      adminMessage: body.adminMessage,
      requestId: c.get("requestId")
    });
    return c.json(out, 200);
  });
  app.use(
    "/v1/admin/returns/:returnId/receive-quarantine",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN", "STORE_MANAGER", "CASHIER"] })
  );
  app.use(
    "/v1/admin/returns/:returnId/qc",
    requireStaff({ allowedRoles: ["OWNER", "ADMIN", "STORE_MANAGER"] })
  );

  app.openapi(customerCreateReturnRoute, async (c) => {
    const auth = c.get("authCustomer")!;
    const out = await requestReturn({
      env: c.env,
      actorType: "CUSTOMER",
      actorId: auth.customerId,
      input: c.req.valid("json"),
      requestId: c.get("requestId")
    });
    return c.json(validateResponseContract(c, ReturnItemSchema, out), 201);
  });

  app.openapi(customerListReturnsRoute, async (c) => {
    const auth = c.get("authCustomer")!;
    const q = c.req.valid("query");
    const out = await listCustomerReturns({
      env: c.env,
      customerId: auth.customerId,
      cursor: q.cursor,
      limit: q.limit
    });
    return c.json(validateResponseContract(c, ReturnListResponseSchema, out), 200);
  });

  app.openapi(adminCreateReturnRoute, async (c) => {
    const staff = c.get("authStaff")!;
    const out = await requestReturn({
      env: c.env,
      actorType: "STAFF",
      actorId: staff.staffId,
      input: c.req.valid("json"),
      requestId: c.get("requestId")
    });
    return c.json(validateResponseContract(c, ReturnItemSchema, out), 201);
  });

  app.openapi(adminReceiveQuarantineRoute, async (c) => {
    const staff = c.get("authStaff")!;
    const { returnId } = c.req.valid("param");
    const out = await receiveReturnIntoQuarantine({
      env: c.env,
      staffId: staff.staffId,
      returnId,
      input: c.req.valid("json"),
      requestId: c.get("requestId")
    });
    return c.json(validateResponseContract(c, ReturnItemSchema, out), 200);
  });

  app.openapi(adminQcDecisionRoute, async (c) => {
    const staff = c.get("authStaff")!;
    const { returnId } = c.req.valid("param");
    const out = await decideReturnQc({
      env: c.env,
      staffId: staff.staffId,
      returnId,
      input: c.req.valid("json"),
      requestId: c.get("requestId")
    });
    return c.json(validateResponseContract(c, ReturnItemSchema, out), 200);
  });
}
