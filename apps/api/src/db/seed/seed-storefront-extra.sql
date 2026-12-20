-- ============================================================================
-- Extra Storefront Showcase Seed Data for LOCAL DB_CORE Development
-- Idempotent (INSERT OR IGNORE). Keeps seed-local.sql 100% untouched so
-- automated backend gate tests remain strictly deterministic.
-- ============================================================================

-- Extra Categories aligned with Storefront navigation (Jewellery, Pooja, Dining, Occasions, Gender)
INSERT OR IGNORE INTO categories (
  id, slug, name, parent_id, default_hsn_code, return_window_days, is_returnable,
  sort_order, is_active, created_at_ms, updated_at_ms
) VALUES
  ('cat_bracelets', 'bracelets', 'Bracelets & Bangles', NULL, '711311', 7, 1, 5, 1, 1767225600000, 1767225600000),
  ('cat_chains', 'chains', 'Chains', NULL, '711311', 7, 1, 6, 1, 1767225600000, 1767225600000),
  ('cat_anklets', 'anklets', 'Foot Chains & Anklets', NULL, '711311', 7, 1, 7, 1, 1767225600000, 1767225600000),
  ('cat_pendants', 'pendants', 'Pendants', NULL, '711311', 7, 1, 8, 1, 1767225600000, 1767225600000),
  ('cat_pooja', 'pooja', 'Pooja Essentials', NULL, '711411', 7, 1, 9, 1, 1767225600000, 1767225600000),
  ('cat_dining', 'dining', 'Silver Dining & Tableware', NULL, '711411', 7, 1, 10, 1, 1767225600000, 1767225600000);

-- Extra Collections aligned with Editorial Split Banners
INSERT OR IGNORE INTO collections (
  id, slug, title, description, hero_media_r2_key, hero_blur_data_url,
  sort_order, is_active, created_at_ms, updated_at_ms
) VALUES
  ('col_divine', 'divine-collection', 'Divine Collection', 'Sacred 990 and 999 pure silver idols, diyas, and pooja artefacts.', '/images/divine-collection.jpg', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 3, 1, 1767225600000, 1767225600000),
  ('col_jewellery_edit', 'silver-jewellery-edit', 'Silver Jewellery Edit', 'Contemporary hallmarked 925 sterling silver pieces crafted for everyday elegance.', '/images/silver-jewellery-edit.jpg', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 4, 1, 1767225600000, 1767225600000);

-- Extra Products across Jewellery, Pooja, and Dining (SKU_QUANTITY for smooth storefront checkout demos)
INSERT OR IGNORE INTO products (
  id, slug, title, subtitle, description, category_id, primary_collection_id,
  hsn_code, purity, inventory_mode, making_charge_mode, making_charge_value, stone_charge_paise,
  reference_gross_weight_mg, reference_less_weight_mg, reference_net_weight_mg,
  custom_attributes_json, card_summary_json, status, published_at_ms, created_at_ms, updated_at_ms
) VALUES
  (
    'prod_open_circle_ring',
    'open-circle-silver-ring',
    'Open Circle Sterling Silver Ring',
    'Minimalist 925 sterling silver ring',
    'Hand-finished 925 sterling silver open-circle silhouette engineered for smooth everyday comfort and enduring shine.',
    'cat_rings', 'col_jewellery_edit', '711311', '925', 'SKU_QUANTITY', 'FLAT_PAISE', 62000, 0,
    6400, 0, 6400,
    '{"plating":"RHODIUM","occasion":["Daily","Festivals"],"isAdjustable":true}',
    '{"slug":"open-circle-silver-ring","title":"Open Circle Sterling Silver Ring","purity":"925","netWeightMg":6400,"inStock":true,"thumbnailR2Key":"/images/categories/statement-rings.jpg"}',
    'ACTIVE', 1767300000000, 1767225600000, 1767225600000
  ),
  (
    'prod_braided_cuff',
    'braided-cuff-silver-bracelet',
    'Braided Cuff 925 Silver Bracelet',
    'Interwoven solid 925 sterling silver cuff',
    'Interwoven dual-strand cuff crafted in solid 925 sterling silver with an adjustable open wrist profile.',
    'cat_bracelets', 'col_jewellery_edit', '711311', '925', 'SKU_QUANTITY', 'PER_GRAM_PAISE', 3500, 0,
    18500, 0, 18500,
    '{"plating":"RHODIUM","occasion":["Daily","Festivals","Marriages"],"isAdjustable":true}',
    '{"slug":"braided-cuff-silver-bracelet","title":"Braided Cuff 925 Silver Bracelet","purity":"925","netWeightMg":18500,"inStock":true,"thumbnailR2Key":"/images/categories/braided-cuffs.jpg"}',
    'ACTIVE', 1767310000000, 1767225600000, 1767225600000
  ),
  (
    'prod_curb_bracelet',
    'classic-curb-silver-bracelet',
    'Classic Curb 925 Silver Bracelet',
    'Timeless flat-bevelled curb bracelet for men & women',
    'Timeless flat-bevelled curb chain bracelet crafted in hallmarked 925 sterling silver with secure clasp.',
    'cat_bracelets', 'col_jewellery_edit', '711311', '925', 'SKU_QUANTITY', 'PER_GRAM_PAISE', 3000, 0,
    14800, 0, 14800,
    '{"plating":"NONE_RAW_SILVER","occasion":["Daily","Men","Festivals"],"claspType":"Lobster"}',
    '{"slug":"classic-curb-silver-bracelet","title":"Classic Curb 925 Silver Bracelet","purity":"925","netWeightMg":14800,"inStock":true,"thumbnailR2Key":"/images/categories/curb-bracelets.jpg"}',
    'ACTIVE', 1767320000000, 1767225600000, 1767225600000
  ),
  (
    'prod_signet_ring',
    'signet-matte-silver-ring',
    'Matte Signet Sterling Silver Ring',
    'Brushed satin-face signet ring in 925 silver',
    'Brushed satin-face signet ring sculpted in solid 925 sterling silver for understated daily wear.',
    'cat_rings', 'col_jewellery_edit', '711311', '925', 'SKU_QUANTITY', 'FLAT_PAISE', 75000, 0,
    9600, 0, 9600,
    '{"plating":"NONE_RAW_SILVER","occasion":["Daily","Men"],"ringSizeIndian":"18"}',
    '{"slug":"signet-matte-silver-ring","title":"Matte Signet Sterling Silver Ring","purity":"925","netWeightMg":9600,"inStock":true,"thumbnailR2Key":"/images/categories/signet-rings.jpg"}',
    'ACTIVE', 1767330000000, 1767225600000, 1767225600000
  ),
  (
    'prod_pearl_studs',
    'mother-of-pearl-swirl-earrings',
    'Mother of Pearl Swirl Earrings',
    'Handcrafted 925 sterling silver pearl studs',
    'Lustrous natural mother-of-pearl framed in handcrafted 925 sterling silver swirl motifs.',
    'cat_earrings', 'col_jewellery_edit', '711311', '925', 'SKU_QUANTITY', 'FLAT_PAISE', 55000, 28000,
    7800, 1400, 6400,
    '{"plating":"OXIDISED_ANTIQUE","occasion":["Women","Festivals","Marriages"],"stoneType":"Mother of Pearl"}',
    '{"slug":"mother-of-pearl-swirl-earrings","title":"Mother of Pearl Swirl Earrings","purity":"925","netWeightMg":6400,"inStock":true,"thumbnailR2Key":"/images/categories/pearl-studs.jpg"}',
    'ACTIVE', 1767340000000, 1767225600000, 1767225600000
  ),
  (
    'prod_sculpted_hoops',
    'sculpted-hoop-silver-earrings',
    'Sculpted Hoop Silver Earrings',
    'Balanced hollow-form 925 hoops',
    'Balanced hollow-form sculpted hoops in 925 sterling silver with secure click-top posts.',
    'cat_earrings', 'col_jewellery_edit', '711311', '925', 'SKU_QUANTITY', 'FLAT_PAISE', 48000, 0,
    6100, 0, 6100,
    '{"plating":"RHODIUM","occasion":["Women","Daily"]}',
    '{"slug":"sculpted-hoop-silver-earrings","title":"Sculpted Hoop Silver Earrings","purity":"925","netWeightMg":6100,"inStock":true,"thumbnailR2Key":"/images/categories/sculpted-hoops.jpg"}',
    'ACTIVE', 1767350000000, 1767225600000, 1767225600000
  ),
  (
    'prod_herringbone_chain',
    'herringbone-flat-silver-chain',
    'Herringbone Flat Silver Chain',
    'Mirror-flat 925 sterling silver chain',
    'Liquid-drape flat herringbone chain crafted in solid 925 sterling silver.',
    'cat_chains', 'col_jewellery_edit', '711311', '925', 'SKU_QUANTITY', 'PER_GRAM_PAISE', 3200, 0,
    22400, 0, 22400,
    '{"plating":"RHODIUM","occasion":["Women","Men","Festivals"],"chainLengthInches":20}',
    '{"slug":"herringbone-flat-silver-chain","title":"Herringbone Flat Silver Chain","purity":"925","netWeightMg":22400,"inStock":true,"thumbnailR2Key":"/images/categories/chains.jpg"}',
    'ACTIVE', 1767360000000, 1767225600000, 1767225600000
  ),
  (
    'prod_hammered_pendant',
    'hammered-oval-pendant',
    'Hammered Oval Silver Pendant',
    'Artisanal hand-hammered 925 silver pendant',
    'Artisanal hand-hammered oval pendant forged in solid 925 sterling silver to catch light from every angle.',
    'cat_pendants', 'col_jewellery_edit', '711311', '925', 'SKU_QUANTITY', 'FLAT_PAISE', 52000, 0,
    5100, 0, 5100,
    '{"plating":"RHODIUM","occasion":["Women","Kids","Daily"],"chainLengthInches":18}',
    '{"slug":"hammered-oval-pendant","title":"Hammered Oval Silver Pendant","purity":"925","netWeightMg":5100,"inStock":true,"thumbnailR2Key":"/images/categories/silver-pendants.jpg"}',
    'ACTIVE', 1767370000000, 1767225600000, 1767225600000
  ),
  (
    'prod_foot_chain_anklet',
    'delicate-anklet-silver-pair',
    'Delicate 925 Silver Anklet Pair',
    'Traditional fine-link payal pair in 925 silver',
    'Graceful everyday silver foot chain pair handcrafted in hallmarked 925 sterling silver.',
    'cat_anklets', 'col_jewellery_edit', '711311', '925', 'SKU_QUANTITY', 'PER_GRAM_PAISE', 2800, 0,
    16500, 0, 16500,
    '{"plating":"NONE_RAW_SILVER","occasion":["Women","Kids","Marriages","Festivals"]}',
    '{"slug":"delicate-anklet-silver-pair","title":"Delicate 925 Silver Anklet Pair","purity":"925","netWeightMg":16500,"inStock":true,"thumbnailR2Key":"/images/categories/foot-chains.jpg"}',
    'ACTIVE', 1767380000000, 1767225600000, 1767225600000
  ),
  (
    'prod_silver_bangle_kids',
    'twisted-wire-bangle',
    'Twisted Wire 925 Silver Bangle',
    'Classic hallmarked 925 bangle for solo or stack styling',
    'Hand-twisted rope profile bangle in hallmarked 925 sterling silver.',
    'cat_bracelets', 'col_jewellery_edit', '711311', '925', 'SKU_QUANTITY', 'PER_GRAM_PAISE', 3000, 0,
    17400, 0, 17400,
    '{"plating":"NONE_RAW_SILVER","occasion":["Women","Kids","Marriages"]}',
    '{"slug":"twisted-wire-bangle","title":"Twisted Wire 925 Silver Bangle","purity":"925","netWeightMg":17400,"inStock":true,"thumbnailR2Key":"/images/categories/bangles.jpg"}',
    'ACTIVE', 1767390000000, 1767225600000, 1767225600000
  ),
  (
    'prod_silver_pooja_set',
    'sacred-silver-diya-kalash-set',
    'Pure Silver Diya & Kalash Set',
    '990 fine silver traditional pooja ensemble',
    'Mirror-polished 990 pure silver handcrafted diya oil lamp paired with a beaded-rim kalash vessel for pooja and housewarming gifting.',
    'cat_pooja', 'col_divine', '711411', '990', 'SKU_QUANTITY', 'PER_GRAM_PAISE', 4200, 0,
    85000, 0, 85000,
    '{"plating":"NONE_RAW_SILVER","occasion":["Housewarming","Festivals","Marriages"]}',
    '{"slug":"sacred-silver-diya-kalash-set","title":"Pure Silver Diya & Kalash Set","purity":"990","netWeightMg":85000,"inStock":true,"thumbnailR2Key":"/images/categories/pooja.jpg"}',
    'ACTIVE', 1767400000000, 1767225600000, 1767225600000
  ),
  (
    'prod_silver_dining_set',
    'royal-silver-bowl-tumbler-set',
    'Pure Silver Dining Bowl & Tumbler Set',
    '990 fine silver heirloom dining tableware',
    'Elegant mirror-polished 990 pure silver bowl, tumbler glass, and artisan serving spoon for festive dining and housewarming gifts.',
    'cat_dining', 'col_divine', '711411', '990', 'SKU_QUANTITY', 'PER_GRAM_PAISE', 4500, 0,
    120000, 0, 120000,
    '{"plating":"NONE_RAW_SILVER","occasion":["Housewarming","Festivals","Marriages"]}',
    '{"slug":"royal-silver-bowl-tumbler-set","title":"Pure Silver Dining Bowl & Tumbler Set","purity":"990","netWeightMg":120000,"inStock":true,"thumbnailR2Key":"/images/categories/dining.jpg"}',
    'ACTIVE', 1767410000000, 1767225600000, 1767225600000
  );

-- Variants
INSERT OR IGNORE INTO product_variants (
  id, product_id, sku_code, title, size_label,
  gross_weight_mg, less_weight_mg, net_weight_mg,
  making_charge_override_paise, stone_charge_paise, is_active, sort_order, created_at_ms, updated_at_ms
) VALUES
  ('var_oc_ring_6', 'prod_open_circle_ring', 'SJ-RNG-925-001-6', 'US 6', 'US 6', 6400, 0, 6400, NULL, 0, 1, 1, 1767225600000, 1767225600000),
  ('var_oc_ring_7', 'prod_open_circle_ring', 'SJ-RNG-925-001-7', 'US 7', 'US 7', 6600, 0, 6600, NULL, 0, 1, 2, 1767225600000, 1767225600000),
  ('var_oc_ring_8', 'prod_open_circle_ring', 'SJ-RNG-925-001-8', 'US 8', 'US 8', 6800, 0, 6800, NULL, 0, 1, 3, 1767225600000, 1767225600000),
  ('var_braided_s', 'prod_braided_cuff', 'SJ-BRC-925-006-S', 'Small', 'Small', 17500, 0, 17500, NULL, 0, 1, 1, 1767225600000, 1767225600000),
  ('var_braided_m', 'prod_braided_cuff', 'SJ-BRC-925-006-M', 'Medium', 'Medium', 18500, 0, 18500, NULL, 0, 1, 2, 1767225600000, 1767225600000),
  ('var_braided_l', 'prod_braided_cuff', 'SJ-BRC-925-006-L', 'Large', 'Large', 19500, 0, 19500, NULL, 0, 1, 3, 1767225600000, 1767225600000),
  ('var_curb_75', 'prod_curb_bracelet', 'SJ-BRC-925-009-75', '7.5 in', '7.5 in', 14800, 0, 14800, NULL, 0, 1, 1, 1767225600000, 1767225600000),
  ('var_signet_18', 'prod_signet_ring', 'SJ-RNG-925-010-18', 'Indian Size 18', 'Size 18', 9600, 0, 9600, NULL, 0, 1, 1, 1767225600000, 1767225600000),
  ('var_pearl_std', 'prod_pearl_studs', 'SJ-EAR-925-002-OS', 'One Size', 'One Size', 7800, 1400, 6400, NULL, 28000, 1, 1, 1767225600000, 1767225600000),
  ('var_hoops_20', 'prod_sculpted_hoops', 'SJ-EAR-925-012-20', '20 mm', '20 mm', 6100, 0, 6100, NULL, 0, 1, 1, 1767225600000, 1767225600000),
  ('var_herringbone_20', 'prod_herringbone_chain', 'SJ-NCK-925-015-20', '20 in', '20 in', 22400, 0, 22400, NULL, 0, 1, 1, 1767225600000, 1767225600000),
  ('var_pendant_18', 'prod_hammered_pendant', 'SJ-PND-925-004-18', '18 in Chain', '18 in', 5100, 0, 5100, NULL, 0, 1, 1, 1767225600000, 1767225600000),
  ('var_anklet_std', 'prod_foot_chain_anklet', 'SJ-ANK-925-020-10', '10.5 in Pair', '10.5 in', 16500, 0, 16500, NULL, 0, 1, 1, 1767225600000, 1767225600000),
  ('var_bangle_24', 'prod_silver_bangle_kids', 'SJ-BRC-925-013-24', '2.4', '2.4', 17400, 0, 17400, NULL, 0, 1, 1, 1767225600000, 1767225600000),
  ('var_pooja_set', 'prod_silver_pooja_set', 'SJ-PJ-990-001', 'Standard Set', 'Standard', 85000, 0, 85000, NULL, 0, 1, 1, 1767225600000, 1767225600000),
  ('var_dining_set', 'prod_silver_dining_set', 'SJ-DN-990-001', '3-Piece Set', '3-Piece', 120000, 0, 120000, NULL, 0, 1, 1, 1767225600000, 1767225600000);

-- Product Media (referencing existing storefront local studio images so every card renders crisply out of the box)
INSERT OR IGNORE INTO product_media (
  id, product_id, variant_id, r2_key_400w, r2_key_800w, r2_key_1800w,
  mime_type, alt_text, blur_data_url, width_px, height_px, sort_order, created_at_ms
) VALUES
  ('med_oc_ring_1', 'prod_open_circle_ring', NULL, '/images/categories/statement-rings.jpg', '/images/categories/statement-rings.jpg', '/images/categories/statement-rings.jpg', 'image/jpeg', 'Open Circle Sterling Silver Ring', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_braided_1', 'prod_braided_cuff', NULL, '/images/categories/braided-cuffs.jpg', '/images/categories/braided-cuffs.jpg', '/images/categories/braided-cuffs.jpg', 'image/jpeg', 'Braided Cuff 925 Silver Bracelet', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_curb_1', 'prod_curb_bracelet', NULL, '/images/categories/curb-bracelets.jpg', '/images/categories/curb-bracelets.jpg', '/images/categories/curb-bracelets.jpg', 'image/jpeg', 'Classic Curb 925 Silver Bracelet', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_signet_1', 'prod_signet_ring', NULL, '/images/categories/signet-rings.jpg', '/images/categories/signet-rings.jpg', '/images/categories/signet-rings.jpg', 'image/jpeg', 'Matte Signet Sterling Silver Ring', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_pearl_1', 'prod_pearl_studs', NULL, '/images/categories/pearl-studs.jpg', '/images/categories/pearl-studs.jpg', '/images/categories/pearl-studs.jpg', 'image/jpeg', 'Mother of Pearl Swirl Earrings', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_hoops_1', 'prod_sculpted_hoops', NULL, '/images/categories/sculpted-hoops.jpg', '/images/categories/sculpted-hoops.jpg', '/images/categories/sculpted-hoops.jpg', 'image/jpeg', 'Sculpted Hoop Silver Earrings', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_chain_1', 'prod_herringbone_chain', NULL, '/images/categories/chains.jpg', '/images/categories/chains.jpg', '/images/categories/chains.jpg', 'image/jpeg', 'Herringbone Flat Silver Chain', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_pendant_1', 'prod_hammered_pendant', NULL, '/images/categories/silver-pendants.jpg', '/images/categories/silver-pendants.jpg', '/images/categories/silver-pendants.jpg', 'image/jpeg', 'Hammered Oval Silver Pendant', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_anklet_1', 'prod_foot_chain_anklet', NULL, '/images/categories/foot-chains.jpg', '/images/categories/foot-chains.jpg', '/images/categories/foot-chains.jpg', 'image/jpeg', 'Delicate 925 Silver Anklet Pair', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_bangle_1', 'prod_silver_bangle_kids', NULL, '/images/categories/bangles.jpg', '/images/categories/bangles.jpg', '/images/categories/bangles.jpg', 'image/jpeg', 'Twisted Wire 925 Silver Bangle', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_pooja_1', 'prod_silver_pooja_set', NULL, '/images/categories/pooja.jpg', '/images/categories/pooja.jpg', '/images/categories/pooja.jpg', 'image/jpeg', 'Pure Silver Diya and Kalash Set', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000),
  ('med_dining_1', 'prod_silver_dining_set', NULL, '/images/categories/dining.jpg', '/images/categories/dining.jpg', '/images/categories/dining.jpg', 'image/jpeg', 'Pure Silver Dining Bowl and Tumbler Set', 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 1200, 1500, 1, 1767225600000);

-- Inventory Balances in online fulfilment warehouse (store_blr_online)
INSERT OR IGNORE INTO inventory_balances (
  id, variant_id, store_id, available_qty, reserved_qty, quarantine_qty, updated_at_ms
) VALUES
  ('inv_oc_ring_6', 'var_oc_ring_6', 'store_blr_online', 20, 0, 0, 1767225600000),
  ('inv_oc_ring_7', 'var_oc_ring_7', 'store_blr_online', 20, 0, 0, 1767225600000),
  ('inv_oc_ring_8', 'var_oc_ring_8', 'store_blr_online', 15, 0, 0, 1767225600000),
  ('inv_braided_s', 'var_braided_s', 'store_blr_online', 12, 0, 0, 1767225600000),
  ('inv_braided_m', 'var_braided_m', 'store_blr_online', 15, 0, 0, 1767225600000),
  ('inv_braided_l', 'var_braided_l', 'store_blr_online', 10, 0, 0, 1767225600000),
  ('inv_curb_75', 'var_curb_75', 'store_blr_online', 18, 0, 0, 1767225600000),
  ('inv_signet_18', 'var_signet_18', 'store_blr_online', 16, 0, 0, 1767225600000),
  ('inv_pearl_std', 'var_pearl_std', 'store_blr_online', 25, 0, 0, 1767225600000),
  ('inv_hoops_20', 'var_hoops_20', 'store_blr_online', 20, 0, 0, 1767225600000),
  ('inv_herringbone_20', 'var_herringbone_20', 'store_blr_online', 14, 0, 0, 1767225600000),
  ('inv_pendant_18', 'var_pendant_18', 'store_blr_online', 22, 0, 0, 1767225600000),
  ('inv_anklet_std', 'var_anklet_std', 'store_blr_online', 18, 0, 0, 1767225600000),
  ('inv_bangle_24', 'var_bangle_24', 'store_blr_online', 16, 0, 0, 1767225600000),
  ('inv_pooja_set', 'var_pooja_set', 'store_blr_online', 10, 0, 0, 1767225600000),
  ('inv_dining_set', 'var_dining_set', 'store_blr_online', 10, 0, 0, 1767225600000);
