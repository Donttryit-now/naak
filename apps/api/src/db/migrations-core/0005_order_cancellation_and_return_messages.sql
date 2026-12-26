CREATE TABLE IF NOT EXISTS order_cancellation_requests (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  customer_id TEXT NOT NULL REFERENCES customers(id),
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  admin_message TEXT,
  reviewed_by_staff_id TEXT REFERENCES staff_users(id),
  reviewed_at_ms INTEGER,
  created_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_cancel_req_order
  ON order_cancellation_requests(order_id, created_at_ms DESC);

CREATE INDEX IF NOT EXISTS idx_order_cancel_req_status
  ON order_cancellation_requests(status, created_at_ms DESC);

ALTER TABLE returns ADD COLUMN customer_note TEXT;
ALTER TABLE returns ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED'));
ALTER TABLE returns ADD COLUMN admin_message TEXT;
ALTER TABLE returns ADD COLUMN approved_by_staff_id TEXT REFERENCES staff_users(id);
ALTER TABLE returns ADD COLUMN approved_at_ms INTEGER;
