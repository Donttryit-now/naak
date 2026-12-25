export type PromotionDiscountKind =
  | "FLAT_PAISE"
  | "PERCENT_BPS"
  | "MAKING_CHARGE_PERCENT_BPS";

export type PromotionVisibility = "PUBLIC" | "PRIVATE";

export interface AdminPromotionRow {
  id: string;
  code: string;
  title: string;
  discount_kind: PromotionDiscountKind;
  discount_value: number;
  min_order_paise: number;
  max_discount_paise: number | null;
  usage_limit_total: number | null;
  usage_limit_per_customer: number | null;
  usage_count: number;
  visibility: PromotionVisibility;
  allowed_emails?: string[];
  allowed_emails_json?: string;
  starts_at_ms: number;
  ends_at_ms: number | null;
  is_active: number;
  created_at_ms?: number;
  updated_at_ms?: number;
}

export type PromotionFilter = "ALL" | "PUBLIC" | "PRIVATE" | "ACTIVE" | "PAUSED";
