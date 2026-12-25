import type {
  ActivePromotionsResponse,
  CheckoutEligiblePromotionItem,
  CheckoutEligiblePromotionsResponse
} from "@silver/api-contracts";
import type { WorkerBindings } from "../../bindings";
import type { CoreDb } from "../../db/core-client";
import {
  countCustomerCouponRedemptions,
  isEmailAllowedForPromotion,
  resolveCustomerEmailById
} from "./eligibility";
import { mapPublicPromotionItem } from "./mapper";
import {
  listActivePromotionsInWindow,
  listAllActivePromotionsInWindow
} from "./repository";

export async function getActiveStorefrontPromotions(
  db: CoreDb,
  nowMs: number
): Promise<ActivePromotionsResponse> {
  const rows = await listActivePromotionsInWindow(db, nowMs);
  const eligible = rows.filter(
    (r) => r.usageLimitTotal === null || r.usageCount < r.usageLimitTotal
  );
  return {
    items: eligible.map(mapPublicPromotionItem)
  };
}

export async function getCustomerAvailablePromotions(
  env: WorkerBindings,
  db: CoreDb,
  customerId: string,
  nowMs: number
): Promise<CheckoutEligiblePromotionsResponse> {
  const [customerEmail, rows] = await Promise.all([
    resolveCustomerEmailById(env, db, customerId),
    listAllActivePromotionsInWindow(db, nowMs)
  ]);

  const items: CheckoutEligiblePromotionItem[] = [];
  for (const r of rows) {
    if (r.usageLimitTotal !== null && r.usageCount >= r.usageLimitTotal) {
      continue;
    }
    if (!isEmailAllowedForPromotion(r, customerEmail)) {
      continue;
    }
    const customerUsedCount =
      r.usageLimitPerCustomer !== null
        ? await countCustomerCouponRedemptions(env, customerId, r.code)
        : 0;
    if (
      r.usageLimitPerCustomer !== null &&
      customerUsedCount >= r.usageLimitPerCustomer
    ) {
      continue;
    }
    items.push({
      id: r.id,
      code: r.code,
      title: r.title,
      discountKind: r.discountKind,
      discountValue: r.discountValue,
      minOrder: { amountMinor: r.minOrderPaise, currency: "INR" },
      maxDiscount:
        r.maxDiscountPaise !== null
          ? { amountMinor: r.maxDiscountPaise, currency: "INR" }
          : null,
      startsAt: new Date(r.startsAtMs).toISOString(),
      endsAt: r.endsAtMs !== null ? new Date(r.endsAtMs).toISOString() : null,
      visibility: r.visibility,
      usageLimitPerCustomer: r.usageLimitPerCustomer,
      customerUsedCount
    });
  }

  // Show exclusive private coupons first, preserving recency order inside each group
  items.sort((a, b) => {
    if (a.visibility !== b.visibility) {
      return a.visibility === "PRIVATE" ? -1 : 1;
    }
    return b.startsAt.localeCompare(a.startsAt);
  });

  return { items };
}
