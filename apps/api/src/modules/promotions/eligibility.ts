import type { PricingQuoteResponse } from "@silver/api-contracts";
import type { WorkerBindings } from "../../bindings";
import type { CoreDb } from "../../db/core-client";
import { decryptPii, loadKeyring } from "../../lib/crypto-keyring";
import { customerFieldAad } from "../customers/mapper";
import { findCustomerById } from "../customers/repository";
import type { PromotionRow } from "../pricing/repository";

export type PromotionReason = NonNullable<
  NonNullable<PricingQuoteResponse["promotion"]>["reason"]
>;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function normalizeAllowedEmails(emails: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of emails) {
    const clean = normalizeEmail(item);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}

export function parseAllowedEmails(
  rawJson: string | null | undefined
): string[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!Array.isArray(parsed)) return [];
    return normalizeAllowedEmails(
      parsed.filter((x): x is string => typeof x === "string")
    );
  } catch {
    return [];
  }
}

export function isEmailAllowedForPromotion(
  promo: Pick<PromotionRow, "visibility" | "allowedEmailsJson">,
  customerEmail: string | null | undefined
): boolean {
  if (promo.visibility !== "PRIVATE") return true;
  if (!customerEmail) return false;
  const target = normalizeEmail(customerEmail);
  if (!target) return false;
  const allowed = parseAllowedEmails(promo.allowedEmailsJson);
  return allowed.includes(target);
}

export async function resolveCustomerEmailById(
  env: WorkerBindings,
  db: CoreDb,
  customerId: string
): Promise<string | null> {
  const customerRow = await findCustomerById(db, customerId);
  if (!customerRow || !customerRow.emailEnc) {
    return null;
  }
  const keyring = await loadKeyring(env.KEYRING_JSON);
  try {
    const email = await decryptPii(
      keyring,
      customerRow.emailEnc,
      customerFieldAad(customerRow.id, "email")
    );
    return email ? normalizeEmail(email) : null;
  } catch {
    return null;
  }
}

export async function countCustomerCouponRedemptions(
  env: WorkerBindings,
  customerId: string,
  code: string
): Promise<number> {
  const row = await env.DB_CORE.prepare(
    `SELECT COUNT(*) AS cnt
     FROM checkout_sessions
     WHERE customer_id = ? AND coupon_code = ? AND status = 'PAID'`
  )
    .bind(customerId, code.trim().toUpperCase())
    .first<{ cnt: number }>();
  return Number(row?.cnt ?? 0);
}

export async function evaluatePromotionEligibility(args: {
  readonly env: WorkerBindings;
  readonly promo: PromotionRow | undefined;
  readonly nowMs: number;
  readonly customerId: string | null;
  readonly customerEmail: string | null;
}): Promise<PromotionReason | null> {
  const { promo, nowMs, customerId, customerEmail } = args;
  if (!promo) return "NOT_FOUND";
  if (promo.isActive !== 1) return "INACTIVE";
  if (nowMs < promo.startsAtMs) return "NOT_STARTED";
  if (promo.endsAtMs !== null && nowMs >= promo.endsAtMs) return "EXPIRED";
  if (
    promo.usageLimitTotal !== null &&
    promo.usageCount >= promo.usageLimitTotal
  ) {
    return "USAGE_LIMIT_REACHED";
  }
  if (!isEmailAllowedForPromotion(promo, customerEmail)) {
    return "NOT_ELIGIBLE";
  }
  if (promo.usageLimitPerCustomer !== null && customerId) {
    const used = await countCustomerCouponRedemptions(
      args.env,
      customerId,
      promo.code
    );
    if (used >= promo.usageLimitPerCustomer) {
      return "PER_CUSTOMER_LIMIT_REACHED";
    }
  }
  return null;
}
