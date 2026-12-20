import { createRoute, z, type OpenAPIHono } from "@hono/zod-openapi";
import {
  OrderDetailResponseSchema,
  OrderListQuerySchema,
  OrderPageResponseSchema
} from "@silver/api-contracts";
import type { AppEnv } from "../../bindings";
import { createRequestCoreDb } from "../../db/core-client";
import { appendAuditLog } from "../../lib/audit-chain";
import { loadKeyring } from "../../lib/crypto-keyring";
import { AppError } from "../../lib/errors";
import { errRes, jsonRes } from "../../lib/openapi-helpers";
import { requireCustomer, requireStaff } from "../../middleware/auth-guard";
import { validateResponseContract } from "../../middleware/response-contract";
import { CanonicalInvoicePacketSchema, verifyArchivedObject } from "../invoicing/archive";
import { mapOrderDetail } from "./mapper";
import { listOrderLinesByOrderId, listPaymentsByOrderId, type OrderRow } from "./repository";
import {
  getCustomerOrderDetail,
  getCustomerOrderInvoicePacket,
  listAdminOrders,
  listCustomerOrders
} from "./service";

export const listAdminOrdersRoute = createRoute({
  method: "get",
  path: "/v1/admin/orders",
  tags: ["Admin Orders"],
  summary: "List all orders (staff)",
  request: { query: OrderListQuerySchema },
  responses: {
    200: jsonRes(OrderPageResponseSchema),
    400: errRes(),
    401: errRes(),
    403: errRes()
  }
});

export const listCustomerOrdersRoute = createRoute({
  method: "get",
  path: "/v1/orders",
  tags: ["Orders"],
  summary: "List customer orders",
  request: { query: OrderListQuerySchema },
  responses: {
    200: jsonRes(OrderPageResponseSchema),
    400: errRes(),
    401: errRes(),
    403: errRes()
  }
});

export const getCustomerOrderDetailRoute = createRoute({
  method: "get",
  path: "/v1/orders/{orderId}",
  tags: ["Orders"],
  summary: "Get order detail",
  request: {
    params: z.strictObject({ orderId: z.string().min(1).max(96) })
  },
  responses: {
    200: jsonRes(OrderDetailResponseSchema),
    401: errRes(),
    403: errRes(),
    404: errRes()
  }
});

export const getCustomerOrderInvoiceRoute = createRoute({
  method: "get",
  path: "/v1/orders/{orderId}/invoice",
  tags: ["Orders"],
  summary: "Get order invoice",
  request: {
    params: z.strictObject({ orderId: z.string().min(1).max(96) })
  },
  responses: {
    200: jsonRes(CanonicalInvoicePacketSchema),
    401: errRes(),
    403: errRes(),
    404: errRes()
  }
});

export function registerOrderRoutes(app: OpenAPIHono<AppEnv>): void {
  app.use(
    "/v1/admin/orders",
    requireStaff({
      allowedRoles: [
        "OWNER",
        "ADMIN",
        "STORE_MANAGER",
        "DISPATCH_STAFF",
        "AUDITOR"
      ]
    })
  );
  app.use(
    "/v1/admin/orders/*",
    requireStaff({
      allowedRoles: [
        "OWNER",
        "ADMIN",
        "STORE_MANAGER",
        "DISPATCH_STAFF",
        "AUDITOR"
      ]
    })
  );
  app.use("/v1/orders", requireCustomer());
  app.use("/v1/orders/*", requireCustomer());

  app.openapi(listAdminOrdersRoute, async (c) => {
    const staff = c.get("authStaff");
    if (!staff) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const query = c.req.valid("query");
    const db = createRequestCoreDb(c);
    const page = await listAdminOrders({ env: c.env, db, query });
    return c.json(
      validateResponseContract(c, OrderPageResponseSchema, page),
      200
    );
  });

  app.get("/v1/admin/orders/:orderId", async (c) => {
    const orderId = c.req.param("orderId");
    const db = createRequestCoreDb(c);
    const orderRow = await c.env.DB_CORE.prepare(
      `SELECT id, order_number AS orderNumber, channel, customer_id AS customerId,
              store_id AS storeId, pos_shift_id AS posShiftId,
              gst_invoice_number AS gstInvoiceNumber, fiscal_year AS fiscalYear,
              seller_gstin AS sellerGstin, buyer_gstin AS buyerGstin,
              kyc_pan_enc AS kycPanEnc, place_of_supply_state_code AS placeOfSupplyStateCode,
              is_inter_state AS isInterState, rate_snapshot_id AS rateSnapshotId,
              subtotal_paise AS subtotalPaise, discount_total_paise AS discountTotalPaise,
              shipping_fee_paise AS shippingFeePaise, cgst_total_paise AS cgstTotalPaise,
              sgst_total_paise AS sgstTotalPaise, igst_total_paise AS igstTotalPaise,
              grand_total_paise AS grandTotalPaise, payment_status AS paymentStatus,
              fulfillment_status AS fulfillmentStatus, archive_vault_r2_key AS archiveVaultR2Key,
              archive_sha256 AS archiveSha256, adjustments_json AS adjustmentsJson,
              shipping_address_enc AS shippingAddressEnc, created_at_ms AS createdAtMs,
              updated_at_ms AS updatedAtMs
       FROM orders WHERE id = ? LIMIT 1`
    ).bind(orderId).first<OrderRow>();
    if (!orderRow) throw new AppError(404, "NOT_FOUND", "Order not found");

    const [keyring, lines, payments, shipmentRes, returnsRes] = await Promise.all([
      loadKeyring(c.env.KEYRING_JSON),
      listOrderLinesByOrderId(db, orderRow.id),
      listPaymentsByOrderId(db, orderRow.id),
      c.env.DB_CORE.prepare(
        `SELECT id, order_id,
                carrier_tier AS carrier_code,
                awb_number,
                status,
                packing_media_r2_key AS dispatch_proof_r2_key,
                tamper_seal_serial,
                weighed_package_grams,
                insured_value_paise,
                manifested_at_ms, delivered_at_ms, created_at_ms
         FROM shipments WHERE order_id = ? ORDER BY created_at_ms DESC LIMIT 1`
      ).bind(orderRow.id).first<Record<string, unknown>>(),
      c.env.DB_CORE.prepare(
        `SELECT id, return_channel, reason_code,
                quarantine_status AS status,
                unboxing_media_r2_key AS unboxing_video_r2_key,
                inspected_gross_weight_mg, created_at_ms
         FROM returns WHERE order_id = ? ORDER BY created_at_ms DESC`
      ).bind(orderRow.id).all<Record<string, unknown>>()
    ]);

    const detail = await mapOrderDetail({ keyring, order: orderRow, lines, payments });
    return c.json({
      order: detail,
      shipment: shipmentRes ?? null,
      returns: returnsRes.results
    }, 200);
  });

  app.get("/v1/admin/orders/:orderId/invoice", async (c) => {
    const orderId = c.req.param("orderId");
    const row = await c.env.DB_CORE.prepare(
      `SELECT archive_vault_r2_key FROM orders WHERE id = ? LIMIT 1`
    ).bind(orderId).first<{ archive_vault_r2_key: string }>();
    if (!row) throw new AppError(404, "NOT_FOUND", "Order not found");
    const ver = await verifyArchivedObject(c.env, row.archive_vault_r2_key);
    if (!ver.exists || !ver.valid) {
      throw new AppError(500, "INTERNAL_ERROR", "Archived invoice integrity check failed");
    }
    const obj = await c.env.ARCHIVE_VAULT.get(row.archive_vault_r2_key);
    if (!obj) throw new AppError(404, "NOT_FOUND", "Archived invoice packet not found");
    return c.json(CanonicalInvoicePacketSchema.parse(JSON.parse(await obj.text())), 200);
  });

  const ALLOWED_ORDER_TRANSITIONS: Readonly<Record<string, readonly string[]>> = {
    CONFIRMED: ["PACKED", "CANCELLED"],
    PACKED: ["SHIPPED", "CANCELLED"],
    SHIPPED: ["DELIVERED"],
    DELIVERED: [],
    POS_HANDOVER: [],
    CANCELLED: [],
    RETURNED: []
  };

  const OrderStatusPatchSchema = z.strictObject({
    fulfillmentStatus: z.enum(["PACKED", "SHIPPED", "DELIVERED", "CANCELLED"]),
    note: z.string().max(400).optional()
  });

  app.patch("/v1/admin/orders/:orderId/status", async (c) => {
    const staff = c.get("authStaff")!;
    if (staff.role === "AUDITOR") throw new AppError(403, "FORBIDDEN", "Auditors are read-only");
    const orderId = c.req.param("orderId");
    const body = OrderStatusPatchSchema.parse(await c.req.json());
    const current = await c.env.DB_CORE.prepare(
      `SELECT id, fulfillment_status, payment_status FROM orders WHERE id = ? LIMIT 1`
    ).bind(orderId).first<{ id: string; fulfillment_status: string; payment_status: string }>();
    if (!current) throw new AppError(404, "NOT_FOUND", "Order not found");
    const allowed = ALLOWED_ORDER_TRANSITIONS[current.fulfillment_status] ?? [];
    if (!allowed.includes(body.fulfillmentStatus)) {
      throw new AppError(
        409,
        "CONFLICT",
        `Cannot transition order from ${current.fulfillment_status} to ${body.fulfillmentStatus}`
      );
    }
    const nowMs = Date.now();
    await c.env.DB_CORE.prepare(
      `UPDATE orders SET fulfillment_status = ?, updated_at_ms = ? WHERE id = ?`
    ).bind(body.fulfillmentStatus, nowMs, orderId).run();
    await appendAuditLog(c.env.DB_OPS_AUDIT, {
      actorType: "STAFF",
      actorId: staff.staffId,
      action: "ORDER_STATUS_UPDATED",
      entityType: "orders",
      entityId: orderId,
      before: { fulfillmentStatus: current.fulfillment_status },
      after: { fulfillmentStatus: body.fulfillmentStatus, note: body.note ?? null },
      requestId: c.get("requestId"),
      nowMs
    });
    return c.json({ id: orderId, fulfillmentStatus: body.fulfillmentStatus }, 200);
  });

  app.openapi(listCustomerOrdersRoute, async (c) => {
    const auth = c.get("authCustomer");
    if (!auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const query = c.req.valid("query");
    const db = createRequestCoreDb(c);
    const page = await listCustomerOrders({
      env: c.env,
      db,
      customerId: auth.customerId,
      query
    });
    return c.json(
      validateResponseContract(c, OrderPageResponseSchema, page),
      200
    );
  });

  app.openapi(getCustomerOrderDetailRoute, async (c) => {
    const auth = c.get("authCustomer");
    if (!auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const { orderId } = c.req.valid("param");
    const db = createRequestCoreDb(c);
    const detail = await getCustomerOrderDetail({
      env: c.env,
      db,
      customerId: auth.customerId,
      orderId
    });
    return c.json(
      validateResponseContract(c, OrderDetailResponseSchema, detail),
      200
    );
  });

  app.openapi(getCustomerOrderInvoiceRoute, async (c) => {
    const auth = c.get("authCustomer");
    if (!auth) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const { orderId } = c.req.valid("param");
    const db = createRequestCoreDb(c);
    const packet = await getCustomerOrderInvoicePacket({
      env: c.env,
      db,
      customerId: auth.customerId,
      orderId
    });
    return c.json(
      validateResponseContract(c, CanonicalInvoicePacketSchema, packet),
      200
    );
  });
}
