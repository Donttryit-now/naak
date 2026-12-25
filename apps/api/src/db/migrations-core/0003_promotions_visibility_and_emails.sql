ALTER TABLE promotions
  ADD COLUMN visibility TEXT NOT NULL DEFAULT 'PUBLIC' CHECK (visibility IN ('PUBLIC', 'PRIVATE'));

ALTER TABLE promotions
  ADD COLUMN allowed_emails_json TEXT NOT NULL DEFAULT '[]';

ALTER TABLE promotions
  ADD COLUMN usage_limit_per_customer INTEGER CHECK (
    usage_limit_per_customer IS NULL OR usage_limit_per_customer > 0
  );

CREATE INDEX idx_promotions_visibility_active
  ON promotions (visibility, is_active, starts_at_ms DESC);

CREATE INDEX idx_checkout_sessions_customer_coupon
  ON checkout_sessions (customer_id, coupon_code, status);
