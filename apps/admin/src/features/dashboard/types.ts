export interface OverviewRecentOrder {
  id: string;
  orderNumber: string;
  channel: "ONLINE" | "POS";
  grandTotalPaise: number;
  paymentStatus: string;
  fulfillmentStatus: string;
  createdAt: string;
}

export interface OverviewAuditEntry {
  id: string;
  seq: number;
  actorType: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
}

export interface AdminDashboardOverviewData {
  generatedAt: string;
  systemFlags: {
    checkoutEnabled: boolean;
    codGlobalEnabled: boolean;
    maintenanceMode: boolean;
    maintenanceBanner: string | null;
    updatedAt: string | null;
    canToggle: boolean;
  };
  paymentGateway: {
    provider: "RAZORPAY" | "CASHFREE";
    configured: boolean;
    webhookConfigured: boolean;
    maxCodOrderPaise: number;
  };
  catalogue: {
    activeProducts: number;
    draftProducts: number;
    archivedProducts: number;
    totalProducts: number;
    activeVariants: number;
    activeCategories: number;
    activeCollections: number;
    publishedContentBlocks: number;
  };
  metalRates: {
    id: string;
    source: string;
    silver925PerGramPaise: number;
    silver990PerGramPaise: number;
    silver999PerGramPaise: number;
    isManualLock: boolean;
    isFresh: boolean;
    effectiveFrom: string;
    validUntil: string;
  } | null;
  unresolvedRateAnomalies: number;
  orders: {
    totalOrders: number;
    ordersToday: number;
    paidRevenueTotalPaise: number;
    paidRevenueTodayPaise: number;
    pendingDispatchCount: number;
    shippedInTransitCount: number;
    recent: OverviewRecentOrder[];
  };
  inventory: {
    activeStores: number;
    totalStores: number;
    onlineWarehouses: number;
    showrooms: number;
    availableSkuUnits: number;
    reservedSkuUnits: number;
    lowStockCount: number;
    outOfStockCount: number;
    availableTaggedPieces: number;
    hallmarkedPieces: number;
  };
  returns: {
    openReturnsCount: number;
    quarantineReturnsCount: number;
    pendingRefundsCount: number;
  };
  promotions: {
    activePromotionsCount: number;
  };
  audit: {
    valid: boolean;
    checkedCount: number;
    totalEntries: number;
    brokenAtSeq: number | null;
    recent: OverviewAuditEntry[];
  };
}
