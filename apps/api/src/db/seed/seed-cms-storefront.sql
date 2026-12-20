-- ============================================================================
-- Seed existing Storefront CMS Sections into DB_CORE.cms_content_blocks
-- Idempotent (INSERT OR IGNORE) — preserves any edits made via Admin Console.
-- ============================================================================

INSERT OR IGNORE INTO cms_content_blocks (
  id, slug, section_type, title, payload_json, is_published, updated_at_ms
) VALUES
(
  'cms_sf_home_hero',
  'home-hero',
  'HERO_BANNER',
  'Home Hero Banner',
  '{"heading":"925 Sterling Silver Collection","subheading":"Handcrafted silver jewellery for everyday elegance","ctaLabel":"Shop Now","ctaHref":"/collections/all","imageSrc":"/images/hero-banner.jpg","imageAlt":"Handcrafted 925 sterling silver jewellery showcase"}',
  1,
  1767225600000
),
(
  'cms_home_announcement',
  'home-announcement',
  'ANNOUNCEMENT_BAR',
  'Top Announcement Bar',
  '{"text":"BIS Hallmarked 925 & 999 Silver · Insured Pan-India Delivery","href":"/collections/all","enabled":false}',
  0,
  1767225600000
),
(
  'cms_home_editorial_split',
  'home-editorial-split',
  'EDITORIAL_STORY',
  'Editorial Split Showcase',
  '{"panels":[{"id":"divine-collection","heading":"Divine Collection","ctaLabel":"Shop","ctaHref":"/collections/divine-collection","imageSrc":"/images/divine-collection.jpg","imageAlt":"Divine 925 pure silver sacred idols and pooja collection"},{"id":"silver-jewellery-edit","heading":"Silver Jewellery Edit","ctaLabel":"Shop","ctaHref":"/collections/silver-jewellery-edit","imageSrc":"/images/silver-jewellery-edit.jpg","imageAlt":"Curated 925 sterling silver jewellery edit"}]}',
  1,
  1767225600000
),
(
  'cms_home_categories',
  'home-categories',
  'EDITORIAL_STORY',
  'Shop by Category',
  '{"heading":"SHOP BY CATEGORY","items":[{"id":"cat-jewellery","slug":"jewellery","label":"JEWELLERY","imageSrc":"/images/categories/jewellery.jpg","href":"/categories/jewellery"},{"id":"cat-pooja","slug":"pooja","label":"POOJA","imageSrc":"/images/categories/pooja.jpg","href":"/categories/pooja"},{"id":"cat-dining","slug":"dining","label":"DINING","imageSrc":"/images/categories/dining.jpg","href":"/categories/dining"}]}',
  1,
  1767225600000
),
(
  'cms_home_gender',
  'home-gender',
  'EDITORIAL_STORY',
  'Shop by Gender',
  '{"heading":"Shop by Gender","description":"Perfect jewellery for Women, Men, Kids","items":[{"id":"gender-women","slug":"women","label":"Women","imageSrc":"/images/gender-women.jpg","href":"/categories/women"},{"id":"gender-men","slug":"men","label":"Men","imageSrc":"/images/gender-men.jpg","href":"/categories/men"},{"id":"gender-kids","slug":"kids","label":"Kids","imageSrc":"/images/gender-kids.jpg","href":"/categories/kids"}]}',
  1,
  1767225600000
),
(
  'cms_home_occasion',
  'home-occasion',
  'EDITORIAL_STORY',
  'Shop by Occasion',
  '{"heading":"Shop by Occasion","description":"Find silver jewellery for weddings, housewarmings and Indian festivals.","items":[{"id":"occasion-marriages","slug":"marriages","label":"Marriages","imageSrc":"/images/occasion-marriages.jpg","href":"/categories/marriages"},{"id":"occasion-housewarming","slug":"housewarming","label":"Housewarming","imageSrc":"/images/occasion-housewarming.jpg","href":"/categories/housewarming"},{"id":"occasion-festivals","slug":"festivals","label":"Festivals","imageSrc":"/images/occasion-festivals.jpg","href":"/categories/festivals"}]}',
  1,
  1767225600000
),
(
  'cms_home_merchandising',
  'home-merchandising',
  'EDITORIAL_STORY',
  'Homepage Product Shelves',
  '{"bestSellersHeading":"Best Sellers","bestSellersCtaLabel":"Shop Best Sellers","bestSellersCtaHref":"/collections/all","newArrivalsHeading":"New Arrivals","newArrivalsCtaLabel":"Shop New Arrivals","newArrivalsCtaHref":"/collections/all","exploreHeading":"Explore Collection","exploreCtaLabel":"Shop All","exploreCtaHref":"/collections/all"}',
  1,
  1767225600000
),
(
  'cms_silver_guide',
  'silver-guide',
  'PURITY_GUIDE',
  'Silver Purity & Hallmark Guide',
  '{"body":"All Shri Gaajanmaa Silver jewellery is crafted in hallmarked 925 sterling silver, while pooja articles and tableware are available in 990 and 999 fine silver. Every piece above the statutory threshold carries a BIS HUID hallmark certificate."}',
  1,
  1767225600000
),
(
  'cms_jewellery_care',
  'jewellery-care',
  'PURITY_GUIDE',
  'Silver Jewellery Care',
  '{"body":"Store your silver jewellery in an airtight pouch away from direct moisture, perfumes, and harsh chemicals. Gently wipe with a soft microfibre cloth after wear to preserve its natural lustre."}',
  1,
  1767225600000
),
(
  'cms_about',
  'about',
  'POLICY_PAGE',
  'About Shri Gaajanmaa Silver',
  '{"body":"Shri Gaajanmaa Silver crafts timeless hallmarked sterling silver jewellery, sacred pooja essentials, and heirloom dining tableware with transparent live-rate pricing."}',
  1,
  1767225600000
);
