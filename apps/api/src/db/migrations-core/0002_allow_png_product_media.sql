-- Allow 'image/png' in product_media.mime_type while preserving STRICT mode and existing rows
CREATE TABLE product_media_new (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  variant_id TEXT REFERENCES product_variants(id),
  r2_key_400w TEXT NOT NULL,
  r2_key_800w TEXT NOT NULL,
  r2_key_1800w TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (
    mime_type IN ('image/webp', 'image/avif', 'image/jpeg', 'image/png', 'video/mp4')
  ),
  alt_text TEXT NOT NULL,
  blur_data_url TEXT NOT NULL,
  width_px INTEGER NOT NULL CHECK (width_px > 0),
  height_px INTEGER NOT NULL CHECK (height_px > 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at_ms INTEGER NOT NULL
) STRICT;

INSERT INTO product_media_new (
  id, product_id, variant_id, r2_key_400w, r2_key_800w, r2_key_1800w,
  mime_type, alt_text, blur_data_url, width_px, height_px, sort_order, created_at_ms
)
SELECT
  id, product_id, variant_id, r2_key_400w, r2_key_800w, r2_key_1800w,
  mime_type, alt_text, blur_data_url, width_px, height_px, sort_order, created_at_ms
FROM product_media;

DROP TABLE product_media;
ALTER TABLE product_media_new RENAME TO product_media;

CREATE INDEX idx_product_media_product
  ON product_media (product_id, sort_order ASC);
