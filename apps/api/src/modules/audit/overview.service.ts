import type { StaffRoleDto } from "@silver/api-contracts";
import type { WorkerBindings } from "../../bindings";
import { createCoreDb } from "../../db/core-client";
import { resolvePaymentGateway } from "../../integrations/payments/factory";
import { verifyAuditChain } from "../../lib/audit-chain";
import { loadEffectiveSystemFlagsWithMeta } from "../../lib/system-flags";
import { loadEffectiveMaxCodOrderPaise } from "../shipping/service";

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 86_400_000;

export interface OverviewRecentOrder {
  readonly id: string;
  readonly orderNumber: string;
  readonly channel: "ONLINE" | "POS";
  readonly grandTotalPaise: number;
  readonly paymentStatus: string;
  readonly fulfillmentStatus: string;
  readonly createdAt: string;
}

export interface OverviewAuditEntry {
  readonly id: string;
  readonly seq: number;
  readonly actorType: string;
  readonly actorId: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly createdAt: string;
}

export interface AdminDashboardOverviewResponse {
  readonly generatedAt: string;
  readonly systemFlags: {
    readonly checkoutEnabled: boolean;
    readonly codGlobalEnabled: boolean;
    readonly maintenanceMode: boolean;
    readonly maintenanceBanner: string | null;
    readonly updatedAt: string | null;
    readonly canToggle: boolean;
  };
  readonly paymentGateway: {
    readonly provider: "RAZORPAY" | "CASHFREE";
    readonly configured: boolean;
    readonly webhookConfigured: boolean;
    readonly maxCodOrderPaise: number;
  };
  readonly catalogue: {
    readonly activeProducts: number;
    readonly draftProducts: number;
    readonly archivedProducts: number;
    readonly totalProducts: number;
    readonly activeVariants: number;
    readonly activeCategories: number;
    readonly activeCollections: number;
    readonly publishedContentBlocks: number;
  };
  readonly metalRates: {
    readonly id: string;
    readonly source: string;
    readonly silver925PerGramPaise: number;
    readonly silver990PerGramPaise: number;
    readonly silver999PerGramPaise: number;
    readonly isManualLock: boolean;
    readonly isFresh: boolean;
    readonly effectiveFrom: string;
    readonly validUntil: string;
  } | null;
  readonly unresolvedRateAnomalies: number;
  readonly orders: {
    readonly totalOrders: number;
    readonly ordersToday: number;
    readonly paidRevenueTotalPaise: number;
    readonly paidRevenueTodayPaise: number;
    readonly pendingDispatchCount: number;
    readonly shippedInTransitCount: number;
    readonly recent: readonly OverviewRecentOrder[];
  };
  readonly inventory: {
    readonly activeStores: number;
    readonly totalStores: number;
    readonly onlineWarehouses: number;
    readonly showrooms: number;
    readonly availableSkuUnits: number;
    readonly reservedSkuUnits: number;
    readonly lowStockCount: number;
    readonly outOfStockCount: number;
    readonly availableTaggedPieces: number;
    readonly hallmarkedPieces: number;
  };
  readonly returns: {
    readonly openReturnsCount: number;
    readonly quarantineReturnsCount: number;
    readonly pendingRefundsCount: number;
  };
  readonly promotions: {
    readonly activePromotionsCount: number;
  };
  readonly audit: {
    readonly valid: boolean;
    readonly checkedCount: number;
    readonly totalEntries: number;
    readonly brokenAtSeq: number | null;
    readonly recent: readonly OverviewAuditEntry[];
  };
}

function toCount(value: unknown): number {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num : 0;
}

export async function getAdminDashboardOverview(args: {
  readonly env: WorkerBindings;
  readonly staffRole: StaffRoleDto;
  readonly nowMs?: number;
}): Promise<AdminDashboardOverviewResponse> {
  const { env, staffRole } = args;
  const nowMs = args.nowMs ?? Date.now();
  const istDayStartMs =
    Math.floor((nowMs + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;

  const gateway = resolvePaymentGateway(env);
  const coreDb = createCoreDb(env);

  const [
    maxCodOrderPaise,
    flagsMeta,
    productsAgg,
    variantsRow,
    categoriesRow,
    collectionsRow,
    contentRow,
    latestRateRow,
    anomaliesRow,
    ordersAgg,
    recentOrdersRes,
    storesAgg,
    inventoryAgg,
    piecesRow,
    hallmarksRow,
    returnsAgg,
    refundsRow,
    promotionsRow,
    auditVerify,
    auditCountRow,
    recentAuditRes
  ] = await Promise.all([
    loadEffectiveMaxCodOrderPaise(env, coreDb),
    loadEffectiveSystemFlagsWithMeta(env),
    env.DB_CORE.prepare(
      `SELECT
         SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active_count,
         SUM(CASE WHEN status = 'DRAFT' THEN 1 ELSE 0 END) AS draft_count,
         SUM(CASE WHEN status = 'ARCHIVED' THEN 1 ELSE 0 END) AS archived_count,
         COUNT(*) AS total_count
       FROM products`
    ).first<{
      active_count: number | null;
      draft_count: number | null;
      archived_count: number | null;
      total_count: number | null;
    }>(),
    env.DB_CORE.prepare(
      `SELECT COUNT(*) AS cnt FROM product_variants WHERE is_active = 1`
    ).first<{ cnt: number | null }>(),
    env.DB_CORE.prepare(
      `SELECT COUNT(*) AS cnt FROM categories WHERE is_active = 1`
    ).first<{ cnt: number | null }>(),
    env.DB_CORE.prepare(
      `SELECT COUNT(*) AS cnt FROM collections WHERE is_active = 1`
    ).first<{ cnt: number | null }>(),
    env.DB_CORE.prepare(
      `SELECT COUNT(*) AS cnt FROM cms_content_blocks WHERE is_published = 1`
    ).first<{ cnt: number | null }>(),
    env.DB_CORE.prepare(
      `SELECT id, source, silver_925_paise_per_gram, silver_990_paise_per_gram,
              silver_999_paise_per_gram, is_manual_lock, effective_from_ms, valid_until_ms
       FROM metal_rate_snapshots
       ORDER BY effective_from_ms DESC, id DESC
       LIMIT 1`
    ).first<{
      id: string;
      source: string;
      silver_925_paise_per_gram: number;
      silver_990_paise_per_gram: number;
      silver_999_paise_per_gram: number;
      is_manual_lock: number;
      effective_from_ms: number;
      valid_until_ms: number;
    }>(),
    env.DB_OPS_AUDIT.prepare(
      `SELECT COUNT(*) AS cnt
       FROM rate_feed_anomalies
       WHERE quarantined_for_admin = 1 AND resolved_by_staff_id IS NULL`
    ).first<{ cnt: number | null }>(),
    env.DB_CORE.prepare(
      `SELECT
         COUNT(*) AS total_orders,
         SUM(CASE WHEN created_at_ms >= ? THEN 1 ELSE 0 END) AS orders_today,
         COALESCE(SUM(CASE WHEN payment_status IN ('PAID', 'PARTIALLY_REFUNDED') THEN grand_total_paise ELSE 0 END), 0) AS paid_revenue_total,
         COALESCE(SUM(CASE WHEN created_at_ms >= ? AND payment_status IN ('PAID', 'PARTIALLY_REFUNDED') THEN grand_total_paise ELSE 0 END), 0) AS paid_revenue_today,
         SUM(CASE WHEN fulfillment_status IN ('CONFIRMED', 'PACKED') THEN 1 ELSE 0 END) AS pending_dispatch,
         SUM(CASE WHEN fulfillment_status = 'SHIPPED' THEN 1 ELSE 0 END) AS shipped_in_transit
       FROM orders`
    )
      .bind(istDayStartMs, istDayStartMs)
      .first<{
        total_orders: number | null;
        orders_today: number | null;
        paid_revenue_total: number | null;
        paid_revenue_today: number | null;
        pending_dispatch: number | null;
        shipped_in_transit: number | null;
      }>(),
    env.DB_CORE.prepare(
      `SELECT id, order_number, channel, grand_total_paise, payment_status,
              fulfillment_status, created_at_ms
       FROM orders
       ORDER BY created_at_ms DESC, id DESC
       LIMIT 5`
    ).all<{
      id: string;
      order_number: string;
      channel: "ONLINE" | "POS";
      grand_total_paise: number;
      payment_status: string;
      fulfillment_status: string;
      created_at_ms: number;
    }>(),
    env.DB_CORE.prepare(
      `SELECT
         SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_stores,
         COUNT(*) AS total_stores,
         SUM(CASE WHEN is_active = 1 AND is_online_warehouse = 1 THEN 1 ELSE 0 END) AS online_warehouses,
         SUM(CASE WHEN is_active = 1 AND is_online_warehouse = 0 THEN 1 ELSE 0 END) AS showrooms
       FROM stores`
    ).first<{
      active_stores: number | null;
      total_stores: number | null;
      online_warehouses: number | null;
      showrooms: number | null;
    }>(),
    env.DB_CORE.prepare(
      `SELECT
         COALESCE(SUM(available_qty), 0) AS available_units,
         COALESCE(SUM(reserved_qty), 0) AS reserved_units,
         SUM(CASE WHEN available_qty > 0 AND available_qty <= 2 THEN 1 ELSE 0 END) AS low_stock_count,
         SUM(CASE WHEN available_qty <= 0 THEN 1 ELSE 0 END) AS out_of_stock_count
       FROM inventory_balances`
    ).first<{
      available_units: number | null;
      reserved_units: number | null;
      low_stock_count: number | null;
      out_of_stock_count: number | null;
    }>(),
    env.DB_CORE.prepare(
      `SELECT COUNT(*) AS cnt FROM pieces WHERE status = 'available'`
    ).first<{ cnt: number | null }>(),
    env.DB_CORE.prepare(
      `SELECT COUNT(*) AS cnt FROM hallmark_records`
    ).first<{ cnt: number | null }>(),
    env.DB_CORE.prepare(
      `SELECT
         SUM(CASE WHEN quarantine_status IN ('REQUESTED', 'IN_TRANSIT', 'RETURNED_QUARANTINE') THEN 1 ELSE 0 END) AS open_returns,
         SUM(CASE WHEN quarantine_status = 'RETURNED_QUARANTINE' THEN 1 ELSE 0 END) AS quarantine_returns
       FROM returns`
    ).first<{
      open_returns: number | null;
      quarantine_returns: number | null;
    }>(),
    env.DB_CORE.prepare(
      `SELECT COUNT(*) AS cnt FROM refunds WHERE status = 'PENDING'`
    ).first<{ cnt: number | null }>(),
    env.DB_CORE.prepare(
      `SELECT COUNT(*) AS cnt
       FROM promotions
       WHERE is_active = 1 AND starts_at_ms <= ? AND (ends_at_ms IS NULL OR ends_at_ms > ?)`
    )
      .bind(nowMs, nowMs)
      .first<{ cnt: number | null }>(),
    verifyAuditChain(env.DB_OPS_AUDIT),
    env.DB_OPS_AUDIT.prepare(
      `SELECT COUNT(*) AS cnt FROM audit_logs`
    ).first<{ cnt: number | null }>(),
    env.DB_OPS_AUDIT.prepare(
      `SELECT id, seq, actor_type, actor_id, action, entity_type, entity_id, created_at_ms
       FROM audit_logs
       ORDER BY seq DESC
       LIMIT 5`
    ).all<{
      id: string;
      seq: number;
      actor_type: string;
      actor_id: string;
      action: string;
      entity_type: string;
      entity_id: string;
      created_at_ms: number;
    }>()
  ]);

  const paymentGateway = {
    provider: gateway.provider,
    configured:
      gateway.provider === "RAZORPAY"
        ? Boolean(env.RAZORPAY_KEY_ID?.trim() && env.RAZORPAY_KEY_SECRET?.trim())
        : Boolean(env.CASHFREE_APP_ID?.trim() && env.CASHFREE_SECRET_KEY?.trim()),
    webhookConfigured:
      gateway.provider === "RAZORPAY"
        ? Boolean(env.RAZORPAY_WEBHOOK_SECRET?.trim())
        : Boolean((env.CASHFREE_WEBHOOK_SECRET || env.CASHFREE_SECRET_KEY)?.trim()),
    maxCodOrderPaise
  };

  const metalRates = latestRateRow
    ? {
        id: latestRateRow.id,
        source: latestRateRow.source,
        silver925PerGramPaise: toCount(latestRateRow.silver_925_paise_per_gram),
        silver990PerGramPaise: toCount(latestRateRow.silver_990_paise_per_gram),
        silver999PerGramPaise: toCount(latestRateRow.silver_999_paise_per_gram),
        isManualLock: latestRateRow.is_manual_lock === 1,
        isFresh:
          latestRateRow.effective_from_ms <= nowMs &&
          latestRateRow.valid_until_ms > nowMs,
        effectiveFrom: new Date(latestRateRow.effective_from_ms).toISOString(),
        validUntil: new Date(latestRateRow.valid_until_ms).toISOString()
      }
    : null;

  return {
    generatedAt: new Date(nowMs).toISOString(),
    systemFlags: {
      checkoutEnabled: flagsMeta.flags.checkoutEnabled,
      codGlobalEnabled: flagsMeta.flags.codGlobalEnabled,
      maintenanceMode: flagsMeta.flags.maintenanceMode,
      maintenanceBanner: flagsMeta.flags.maintenanceBanner,
      updatedAt:
        flagsMeta.updatedAtMs !== null
          ? new Date(flagsMeta.updatedAtMs).toISOString()
          : null,
      canToggle: staffRole === "OWNER" || staffRole === "ADMIN"
    },
    paymentGateway,
    catalogue: {
      activeProducts: toCount(productsAgg?.active_count),
      draftProducts: toCount(productsAgg?.draft_count),
      archivedProducts: toCount(productsAgg?.archived_count),
      totalProducts: toCount(productsAgg?.total_count),
      activeVariants: toCount(variantsRow?.cnt),
      activeCategories: toCount(categoriesRow?.cnt),
      activeCollections: toCount(collectionsRow?.cnt),
      publishedContentBlocks: toCount(contentRow?.cnt)
    },
    metalRates,
    unresolvedRateAnomalies: toCount(anomaliesRow?.cnt),
    orders: {
      totalOrders: toCount(ordersAgg?.total_orders),
      ordersToday: toCount(ordersAgg?.orders_today),
      paidRevenueTotalPaise: toCount(ordersAgg?.paid_revenue_total),
      paidRevenueTodayPaise: toCount(ordersAgg?.paid_revenue_today),
      pendingDispatchCount: toCount(ordersAgg?.pending_dispatch),
      shippedInTransitCount: toCount(ordersAgg?.shipped_in_transit),
      recent: recentOrdersRes.results.map((r) => ({
        id: r.id,
        orderNumber: r.order_number,
        channel: r.channel,
        grandTotalPaise: toCount(r.grand_total_paise),
        paymentStatus: r.payment_status,
        fulfillmentStatus: r.fulfillment_status,
        createdAt: new Date(r.created_at_ms).toISOString()
      }))
    },
    inventory: {
      activeStores: toCount(storesAgg?.active_stores),
      totalStores: toCount(storesAgg?.total_stores),
      onlineWarehouses: toCount(storesAgg?.online_warehouses),
      showrooms: toCount(storesAgg?.showrooms),
      availableSkuUnits: toCount(inventoryAgg?.available_units),
      reservedSkuUnits: toCount(inventoryAgg?.reserved_units),
      lowStockCount: toCount(inventoryAgg?.low_stock_count),
      outOfStockCount: toCount(inventoryAgg?.out_of_stock_count),
      availableTaggedPieces: toCount(piecesRow?.cnt),
      hallmarkedPieces: toCount(hallmarksRow?.cnt)
    },
    returns: {
      openReturnsCount: toCount(returnsAgg?.open_returns),
      quarantineReturnsCount: toCount(returnsAgg?.quarantine_returns),
      pendingRefundsCount: toCount(refundsRow?.cnt)
    },
    promotions: {
      activePromotionsCount: toCount(promotionsRow?.cnt)
    },
    audit: {
      valid: auditVerify.valid,
      checkedCount: auditVerify.checkedRows,
      totalEntries: toCount(auditCountRow?.cnt),
      brokenAtSeq: auditVerify.tamperedSeq,
      recent: recentAuditRes.results.map((r) => ({
        id: r.id,
        seq: toCount(r.seq),
        actorType: r.actor_type,
        actorId: r.actor_id,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        createdAt: new Date(r.created_at_ms).toISOString()
      }))
    }
  };
}
