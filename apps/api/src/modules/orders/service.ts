import type {
  OrderDetailResponse,
  OrderListQuery,
  OrderPageResponse
} from "@silver/api-contracts";
import type { WorkerBindings } from "../../bindings";
import type { CoreDb } from "../../db/core-client";
import { loadKeyring } from "../../lib/crypto-keyring";
import { decodeKeysetCursor, encodeKeysetCursor } from "../../lib/cursor";
import { AppError } from "../../lib/errors";
import {
  CanonicalInvoicePacketSchema,
  verifyArchivedObject,
  type CanonicalInvoicePacket
} from "../invoicing/archive";
import { mapOrderDetail, mapOrderSummary } from "./mapper";
import {
  countOrderItemsForOrders,
  findOrderByIdForCustomer,
  listOrderLinesByOrderId,
  listOrdersPageForAdmin,
  listOrdersPageForCustomer,
  listPaymentsByOrderId
} from "./repository";

async function buildOrderPage(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly cursorScope: string;
  readonly query: OrderListQuery;
  readonly fetchRows: (cursor: Awaited<ReturnType<typeof decodeKeysetCursor>> | null) => Promise<Awaited<ReturnType<typeof listOrdersPageForCustomer>>>;
}): Promise<OrderPageResponse> {
  const keyring = await loadKeyring(args.env.KEYRING_JSON);
  const cursor = args.query.cursor
    ? await decodeKeysetCursor(keyring, args.cursorScope, args.query.cursor)
    : null;

  const rows = await args.fetchRows(cursor);
  const hasMore = rows.length > args.query.limit;
  const slice = hasMore ? rows.slice(0, args.query.limit) : rows;
  const itemCounts = await countOrderItemsForOrders(
    args.db,
    slice.map((r) => r.id)
  );

  const items = slice.map((row) =>
    mapOrderSummary(row, itemCounts.get(row.id) ?? 0)
  );

  const last = slice[slice.length - 1];
  const nextCursor =
    hasMore && last
      ? await encodeKeysetCursor(keyring, args.cursorScope, {
          sortMs: last.createdAtMs,
          id: last.id
        })
      : null;

  return { items, nextCursor, hasMore };
}

export async function listCustomerOrders(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
  readonly query: OrderListQuery;
}): Promise<OrderPageResponse> {
  return buildOrderPage({
    env: args.env,
    db: args.db,
    cursorScope: `orders:${args.customerId}`,
    query: args.query,
    fetchRows: (cursor) =>
      listOrdersPageForCustomer({
        db: args.db,
        customerId: args.customerId,
        limitPlusOne: args.query.limit + 1,
        cursor
      })
  });
}

export async function listAdminOrders(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly query: OrderListQuery;
}): Promise<OrderPageResponse> {
  return buildOrderPage({
    env: args.env,
    db: args.db,
    cursorScope: "admin:orders",
    query: args.query,
    fetchRows: (cursor) =>
      listOrdersPageForAdmin({
        db: args.db,
        limitPlusOne: args.query.limit + 1,
        cursor
      })
  });
}

export async function getCustomerOrderDetail(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
  readonly orderId: string;
}): Promise<OrderDetailResponse> {
  const order = await findOrderByIdForCustomer(
    args.db,
    args.orderId,
    args.customerId
  );
  if (!order) {
    throw new AppError(404, "NOT_FOUND", "Order not found");
  }

  const [keyring, lines, payments] = await Promise.all([
    loadKeyring(args.env.KEYRING_JSON),
    listOrderLinesByOrderId(args.db, order.id),
    listPaymentsByOrderId(args.db, order.id)
  ]);

  return mapOrderDetail({ keyring, order, lines, payments });
}

export async function getCustomerOrderInvoicePacket(args: {
  readonly env: WorkerBindings;
  readonly db: CoreDb;
  readonly customerId: string;
  readonly orderId: string;
}): Promise<CanonicalInvoicePacket> {
  const order = await findOrderByIdForCustomer(
    args.db,
    args.orderId,
    args.customerId
  );
  if (!order) {
    throw new AppError(404, "NOT_FOUND", "Order not found");
  }

  const verification = await verifyArchivedObject(
    args.env,
    order.archiveVaultR2Key
  );
  if (!verification.exists || !verification.valid) {
    throw new AppError(
      500,
      "INTERNAL_ERROR",
      "Archived invoice integrity check failed"
    );
  }

  const object = await args.env.ARCHIVE_VAULT.get(order.archiveVaultR2Key);
  if (!object) {
    throw new AppError(404, "NOT_FOUND", "Archived invoice packet not found");
  }

  return CanonicalInvoicePacketSchema.parse(JSON.parse(await object.text()));
}
