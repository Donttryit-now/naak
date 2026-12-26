import type { WorkerBindings } from "../../bindings";
import { appendAuditLog } from "../../lib/audit-chain";
import { AppError } from "../../lib/errors";

export interface CancellationRequestDto {
  readonly id: string;
  readonly orderId: string;
  readonly customerId: string;
  readonly reason: string;
  readonly status: "PENDING" | "APPROVED" | "REJECTED";
  readonly adminMessage: string | null;
  readonly reviewedByStaffId: string | null;
  readonly reviewedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AdminCancellationRequestRow {
  readonly id: string;
  readonly order_id: string;
  readonly customer_id: string;
  readonly reason: string;
  readonly status: "PENDING" | "APPROVED" | "REJECTED";
  readonly admin_message: string | null;
  readonly reviewed_by_staff_id: string | null;
  readonly reviewed_at_ms: number | null;
  readonly created_at_ms: number;
  readonly updated_at_ms: number;
  readonly order_number: string;
  readonly gst_invoice_number: string;
  readonly grand_total_paise: number;
  readonly payment_status: string;
  readonly fulfillment_status: string;
  readonly channel: string;
}

function mapCancelDto(row: {
  id: string;
  order_id: string;
  customer_id: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  admin_message: string | null;
  reviewed_by_staff_id: string | null;
  reviewed_at_ms: number | null;
  created_at_ms: number;
  updated_at_ms: number;
}): CancellationRequestDto {
  return {
    id: row.id,
    orderId: row.order_id,
    customerId: row.customer_id,
    reason: row.reason,
    status: row.status,
    adminMessage: row.admin_message,
    reviewedByStaffId: row.reviewed_by_staff_id,
    reviewedAt:
      row.reviewed_at_ms !== null
        ? new Date(Number(row.reviewed_at_ms)).toISOString()
        : null,
    createdAt: new Date(Number(row.created_at_ms)).toISOString(),
    updatedAt: new Date(Number(row.updated_at_ms)).toISOString()
  };
}

export async function requestOrderCancellation(args: {
  readonly env: WorkerBindings;
  readonly customerId: string;
  readonly orderId: string;
  readonly reason: string;
  readonly requestId: string;
  readonly nowMs?: number;
}): Promise<CancellationRequestDto> {
  const nowMs = args.nowMs ?? Date.now();
  const order = await args.env.DB_CORE.prepare(
    `SELECT id, fulfillment_status FROM orders WHERE id = ? AND customer_id = ? LIMIT 1`
  )
    .bind(args.orderId, args.customerId)
    .first<{ id: string; fulfillment_status: string }>();

  if (!order) {
    throw new AppError(404, "NOT_FOUND", "Order not found");
  }

  if (
    order.fulfillment_status === "DELIVERED" ||
    order.fulfillment_status === "POS_HANDOVER"
  ) {
    throw new AppError(
      409,
      "CONFLICT",
      "Delivered orders cannot be cancelled. Please submit a return request instead."
    );
  }

  if (
    order.fulfillment_status === "CANCELLED" ||
    order.fulfillment_status === "RETURNED"
  ) {
    throw new AppError(
      409,
      "CONFLICT",
      "Order is already cancelled or returned."
    );
  }

  const existingPending = await args.env.DB_CORE.prepare(
    `SELECT id FROM order_cancellation_requests WHERE order_id = ? AND status = 'PENDING' LIMIT 1`
  )
    .bind(order.id)
    .first<{ id: string }>();

  if (existingPending) {
    throw new AppError(
      409,
      "CONFLICT",
      "A cancellation request is already pending admin review."
    );
  }

  const id = `creq_${crypto.randomUUID().replaceAll("-", "")}`;
  await args.env.DB_CORE.prepare(
    `INSERT INTO order_cancellation_requests (
       id, order_id, customer_id, reason, status, admin_message,
       reviewed_by_staff_id, reviewed_at_ms, created_at_ms, updated_at_ms
     ) VALUES (?, ?, ?, ?, 'PENDING', NULL, NULL, NULL, ?, ?)`
  )
    .bind(id, order.id, args.customerId, args.reason.trim(), nowMs, nowMs)
    .run();

  await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "SYSTEM",
    actorId: args.customerId,
    action: "ORDER_CANCEL_REQUESTED",
    entityType: "orders",
    entityId: order.id,
    after: { requestId: id, reason: args.reason.trim() },
    requestId: args.requestId,
    nowMs
  });

  return {
    id,
    orderId: order.id,
    customerId: args.customerId,
    reason: args.reason.trim(),
    status: "PENDING",
    adminMessage: null,
    reviewedByStaffId: null,
    reviewedAt: null,
    createdAt: new Date(nowMs).toISOString(),
    updatedAt: new Date(nowMs).toISOString()
  };
}

export async function listAdminCancellationRequests(args: {
  readonly env: WorkerBindings;
  readonly status?: "PENDING" | "APPROVED" | "REJECTED";
}): Promise<AdminCancellationRequestRow[]> {
  const res = args.status
    ? await args.env.DB_CORE.prepare(
        `SELECT cr.id, cr.order_id, cr.customer_id, cr.reason, cr.status, cr.admin_message,
                cr.reviewed_by_staff_id, cr.reviewed_at_ms, cr.created_at_ms, cr.updated_at_ms,
                o.order_number, o.gst_invoice_number, o.grand_total_paise,
                o.payment_status, o.fulfillment_status, o.channel
         FROM order_cancellation_requests cr
         JOIN orders o ON o.id = cr.order_id
         WHERE cr.status = ?
         ORDER BY cr.created_at_ms DESC
         LIMIT 100`
      )
        .bind(args.status)
        .all<AdminCancellationRequestRow>()
    : await args.env.DB_CORE.prepare(
        `SELECT cr.id, cr.order_id, cr.customer_id, cr.reason, cr.status, cr.admin_message,
                cr.reviewed_by_staff_id, cr.reviewed_at_ms, cr.created_at_ms, cr.updated_at_ms,
                o.order_number, o.gst_invoice_number, o.grand_total_paise,
                o.payment_status, o.fulfillment_status, o.channel
         FROM order_cancellation_requests cr
         JOIN orders o ON o.id = cr.order_id
         ORDER BY cr.created_at_ms DESC
         LIMIT 100`
      ).all<AdminCancellationRequestRow>();
  return res.results;
}

export async function decideOrderCancellation(args: {
  readonly env: WorkerBindings;
  readonly staffId: string;
  readonly requestId: string;
  readonly decision: "APPROVE" | "REJECT";
  readonly adminMessage?: string;
  readonly traceRequestId: string;
  readonly nowMs?: number;
}): Promise<CancellationRequestDto> {
  const nowMs = args.nowMs ?? Date.now();
  const row = await args.env.DB_CORE.prepare(
    `SELECT cr.id, cr.order_id, cr.customer_id, cr.reason, cr.status, cr.admin_message,
            cr.reviewed_by_staff_id, cr.reviewed_at_ms, cr.created_at_ms, cr.updated_at_ms,
            o.store_id, o.fulfillment_status
     FROM order_cancellation_requests cr
     JOIN orders o ON o.id = cr.order_id
     WHERE cr.id = ?
     LIMIT 1`
  )
    .bind(args.requestId)
    .first<{
      id: string;
      order_id: string;
      customer_id: string;
      reason: string;
      status: "PENDING" | "APPROVED" | "REJECTED";
      admin_message: string | null;
      reviewed_by_staff_id: string | null;
      reviewed_at_ms: number | null;
      created_at_ms: number;
      updated_at_ms: number;
      store_id: string;
      fulfillment_status: string;
    }>();

  if (!row) {
    throw new AppError(404, "NOT_FOUND", "Cancellation request not found");
  }
  if (row.status !== "PENDING") {
    throw new AppError(
      409,
      "CONFLICT",
      `Cancellation request has already been ${row.status}`
    );
  }

  const trimmedMessage = args.adminMessage?.trim() || null;

  if (args.decision === "APPROVE") {
    if (
      row.fulfillment_status === "DELIVERED" ||
      row.fulfillment_status === "POS_HANDOVER" ||
      row.fulfillment_status === "RETURNED"
    ) {
      throw new AppError(
        409,
        "CONFLICT",
        "Cannot approve cancellation for a delivered or returned order"
      );
    }

    const linesRes = await args.env.DB_CORE.prepare(
      `SELECT variant_id, piece_id, quantity FROM order_lines WHERE order_id = ?`
    )
      .bind(row.order_id)
      .all<{ variant_id: string; piece_id: string | null; quantity: number }>();

    const stmts: D1PreparedStatement[] = [
      args.env.DB_CORE.prepare(
        `UPDATE order_cancellation_requests
         SET status = 'APPROVED', admin_message = ?, reviewed_by_staff_id = ?,
             reviewed_at_ms = ?, updated_at_ms = ?
         WHERE id = ? AND status = 'PENDING'`
      ).bind(trimmedMessage, args.staffId, nowMs, nowMs, row.id),
      args.env.DB_CORE.prepare(
        `UPDATE orders SET fulfillment_status = 'CANCELLED', updated_at_ms = ? WHERE id = ?`
      ).bind(nowMs, row.order_id)
    ];

    // Restore inventory atomically
    for (const line of linesRes.results) {
      if (line.piece_id) {
        stmts.push(
          args.env.DB_CORE.prepare(
            `UPDATE pieces SET status = 'available', sold_order_id = NULL, updated_at_ms = ? WHERE id = ?`
          ).bind(nowMs, line.piece_id)
        );
      }
      stmts.push(
        args.env.DB_CORE.prepare(
          `INSERT INTO inventory_balances (
             id, variant_id, store_id, available_qty, reserved_qty, quarantine_qty, updated_at_ms
           ) VALUES (?, ?, ?, ?, 0, 0, ?)
           ON CONFLICT(variant_id, store_id) DO UPDATE SET
             available_qty = inventory_balances.available_qty + excluded.available_qty,
             updated_at_ms = excluded.updated_at_ms`
        ).bind(
          `inv_${crypto.randomUUID().slice(0, 12)}`,
          line.variant_id,
          row.store_id,
          line.quantity,
          nowMs
        )
      );
    }

    await args.env.DB_CORE.batch(stmts);

    await appendAuditLog(args.env.DB_OPS_AUDIT, {
      actorType: "STAFF",
      actorId: args.staffId,
      action: "ORDER_CANCEL_APPROVED",
      entityType: "orders",
      entityId: row.order_id,
      before: { fulfillmentStatus: row.fulfillment_status, requestStatus: "PENDING" },
      after: {
        fulfillmentStatus: "CANCELLED",
        requestId: row.id,
        requestStatus: "APPROVED",
        adminMessage: trimmedMessage
      },
      requestId: args.traceRequestId,
      nowMs
    });

    return mapCancelDto({
      ...row,
      status: "APPROVED",
      admin_message: trimmedMessage,
      reviewed_by_staff_id: args.staffId,
      reviewed_at_ms: nowMs,
      updated_at_ms: nowMs
    });
  }

  await args.env.DB_CORE.prepare(
    `UPDATE order_cancellation_requests
     SET status = 'REJECTED', admin_message = ?, reviewed_by_staff_id = ?,
         reviewed_at_ms = ?, updated_at_ms = ?
     WHERE id = ? AND status = 'PENDING'`
  )
    .bind(trimmedMessage, args.staffId, nowMs, nowMs, row.id)
    .run();

  await appendAuditLog(args.env.DB_OPS_AUDIT, {
    actorType: "STAFF",
    actorId: args.staffId,
    action: "ORDER_CANCEL_REJECTED",
    entityType: "orders",
    entityId: row.order_id,
    before: { requestStatus: "PENDING" },
    after: {
      requestId: row.id,
      requestStatus: "REJECTED",
      adminMessage: trimmedMessage
    },
    requestId: args.traceRequestId,
    nowMs
  });

  return mapCancelDto({
    ...row,
    status: "REJECTED",
    admin_message: trimmedMessage,
    reviewed_by_staff_id: args.staffId,
    reviewed_at_ms: nowMs,
    updated_at_ms: nowMs
  });
}

export async function getCustomerOrderLifecycle(args: {
  readonly env: WorkerBindings;
  readonly customerId: string;
  readonly orderId: string;
}) {
  const order = await args.env.DB_CORE.prepare(
    `SELECT id, fulfillment_status, payment_status FROM orders WHERE id = ? AND customer_id = ? LIMIT 1`
  )
    .bind(args.orderId, args.customerId)
    .first<{ id: string; fulfillment_status: string; payment_status: string }>();

  if (!order) {
    throw new AppError(404, "NOT_FOUND", "Order not found");
  }

  const [shipmentRow, cancelRes, returnsRes, refundsRes] = await Promise.all([
    args.env.DB_CORE.prepare(
      `SELECT id, carrier_tier, awb_number, status, delivered_at_ms, manifested_at_ms
       FROM shipments WHERE order_id = ? ORDER BY created_at_ms DESC LIMIT 1`
    )
      .bind(order.id)
      .first<{
        id: string;
        carrier_tier: string;
        awb_number: string | null;
        status: string;
        delivered_at_ms: number | null;
        manifested_at_ms: number | null;
      }>(),
    args.env.DB_CORE.prepare(
      `SELECT id, order_id, customer_id, reason, status, admin_message,
              reviewed_by_staff_id, reviewed_at_ms, created_at_ms, updated_at_ms
       FROM order_cancellation_requests
       WHERE order_id = ?
       ORDER BY created_at_ms DESC`
    )
      .bind(order.id)
      .all<{
        id: string;
        order_id: string;
        customer_id: string;
        reason: string;
        status: "PENDING" | "APPROVED" | "REJECTED";
        admin_message: string | null;
        reviewed_by_staff_id: string | null;
        reviewed_at_ms: number | null;
        created_at_ms: number;
        updated_at_ms: number;
      }>(),
    args.env.DB_CORE.prepare(
      `SELECT r.id, r.order_line_id, ol.title_snapshot AS item_title,
              r.quantity, r.reason_code, r.customer_note, r.return_channel,
              r.approval_status, r.quarantine_status, r.admin_message,
              r.approved_at_ms, r.created_at_ms, r.updated_at_ms
       FROM returns r
       LEFT JOIN order_lines ol ON ol.id = r.order_line_id
       WHERE r.order_id = ?
       ORDER BY r.created_at_ms DESC`
    )
      .bind(order.id)
      .all<{
        id: string;
        order_line_id: string;
        item_title: string | null;
        quantity: number;
        reason_code: string;
        customer_note: string | null;
        return_channel: string;
        approval_status: "PENDING" | "APPROVED" | "REJECTED";
        quarantine_status: string;
        admin_message: string | null;
        approved_at_ms: number | null;
        created_at_ms: number;
        updated_at_ms: number;
      }>(),
    args.env.DB_CORE.prepare(
      `SELECT id, return_id, credit_note_number, amount_paise, status, created_at_ms
       FROM refunds WHERE order_id = ? ORDER BY created_at_ms DESC`
    )
      .bind(order.id)
      .all<{
        id: string;
        return_id: string | null;
        credit_note_number: string;
        amount_paise: number;
        status: string;
        created_at_ms: number;
      }>()
  ]);

  return {
    orderId: order.id,
    fulfillmentStatus: order.fulfillment_status,
    paymentStatus: order.payment_status,
    shipment: shipmentRow
      ? {
          id: shipmentRow.id,
          carrierTier: shipmentRow.carrier_tier,
          awbNumber: shipmentRow.awb_number,
          status: shipmentRow.status,
          manifestedAt:
            shipmentRow.manifested_at_ms !== null
              ? new Date(shipmentRow.manifested_at_ms).toISOString()
              : null,
          deliveredAt:
            shipmentRow.delivered_at_ms !== null
              ? new Date(shipmentRow.delivered_at_ms).toISOString()
              : null
        }
      : null,
    cancellationRequests: cancelRes.results.map(mapCancelDto),
    returns: returnsRes.results.map((r) => ({
      id: r.id,
      orderLineId: r.order_line_id,
      itemTitle: r.item_title,
      qty: r.quantity,
      reasonCode: r.reason_code,
      customerNote: r.customer_note,
      returnChannel: r.return_channel,
      approvalStatus: r.approval_status,
      quarantineStatus: r.quarantine_status,
      adminMessage: r.admin_message,
      approvedAt:
        r.approved_at_ms !== null
          ? new Date(r.approved_at_ms).toISOString()
          : null,
      createdAt: new Date(r.created_at_ms).toISOString(),
      updatedAt: new Date(r.updated_at_ms).toISOString()
    })),
    refunds: refundsRes.results.map((rf) => ({
      id: rf.id,
      returnId: rf.return_id,
      creditNoteNumber: rf.credit_note_number,
      amountPaise: Number(rf.amount_paise),
      status: rf.status,
      createdAt: new Date(rf.created_at_ms).toISOString()
    }))
  };
}
