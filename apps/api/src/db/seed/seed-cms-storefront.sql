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
  'cms_home_layout',
  'home-layout',
  'EDITORIAL_STORY',
  'Homepage Layout & Section Order',
  '{"sections":[{"id":"sec-hero","kind":"hero","slug":"home-hero","label":"Hero Banner","visible":true},{"id":"sec-categories","kind":"categories","slug":"home-categories","label":"Shop by Category","visible":true},{"id":"sec-best-sellers","kind":"product-shelf","slug":"home-merchandising","shelfKey":"bestSellers","label":"Best Sellers","visible":true},{"id":"sec-editorial-split","kind":"editorial-split","slug":"home-editorial-split","label":"Editorial Split Showcase","visible":true},{"id":"sec-new-arrivals","kind":"product-shelf","slug":"home-merchandising","shelfKey":"newArrivals","label":"New Arrivals","visible":true},{"id":"sec-gender","kind":"gender","slug":"home-gender","label":"Shop by Gender","visible":true},{"id":"sec-occasion","kind":"occasion","slug":"home-occasion","label":"Shop by Occasion","visible":true},{"id":"sec-explore","kind":"product-shelf","slug":"home-merchandising","shelfKey":"explore","label":"Explore Collection","visible":true}]}',
  1,
  1767225600000
),
(
  'cms_home_categories',
  'home-categories',
  'EDITORIAL_STORY',
  'Shop by Category',
  '{"heading":"SHOP BY CATEGORY","items":[{"id":"cat-jewellery","slug":"jewellery","label":"JEWELLERY","imageSrc":"/images/categories/jewellery.jpg","imageAlt":"925 sterling silver jewellery","href":"/categories/jewellery","subcategories":[{"id":"sub-chains","label":"Chains","href":"/categories/chains","imageSrc":"/images/categories/chains.jpg","imageAlt":"925 sterling silver chains"},{"id":"sub-bangles","label":"Bangles","href":"/categories/bracelets","imageSrc":"/images/categories/bangles.jpg","imageAlt":"925 sterling silver bangles"},{"id":"sub-foot-chains","label":"Foot Chains","href":"/categories/anklets","imageSrc":"/images/categories/foot-chains.jpg","imageAlt":"925 sterling silver foot chains and anklets"},{"id":"sub-rings","label":"Rings","href":"/categories/rings","imageSrc":"/images/categories/statement-rings.jpg","imageAlt":"925 sterling silver rings"}]},{"id":"cat-pooja","slug":"pooja","label":"POOJA","imageSrc":"/images/categories/pooja.jpg","imageAlt":"925 pure silver pooja essentials","href":"/categories/pooja","subcategories":[{"id":"sub-silver-diya","label":"Silver Diya","href":"/categories/pooja","imageSrc":"/images/categories/pooja.jpg","imageAlt":"925 pure silver diya"},{"id":"sub-silver-kalash","label":"Silver Kalash","href":"/categories/pooja","imageSrc":"/images/categories/pooja.jpg","imageAlt":"925 pure silver kalash"},{"id":"sub-pooja-thali","label":"Pooja Thali","href":"/categories/pooja","imageSrc":"/images/categories/pooja.jpg","imageAlt":"925 pure silver pooja thali"},{"id":"sub-silver-idols","label":"Silver Idols","href":"/categories/pooja","imageSrc":"/images/categories/pooja.jpg","imageAlt":"925 pure silver idols"}]},{"id":"cat-dining","slug":"dining","label":"DINING","imageSrc":"/images/categories/dining.jpg","imageAlt":"925 pure silver dining and tableware","href":"/categories/dining","subcategories":[{"id":"sub-silver-bowls","label":"Silver Bowls","href":"/categories/dining","imageSrc":"/images/categories/dining.jpg","imageAlt":"925 pure silver bowls"},{"id":"sub-silver-glasses","label":"Silver Glasses","href":"/categories/dining","imageSrc":"/images/categories/dining.jpg","imageAlt":"925 pure silver glasses"},{"id":"sub-serving-spoons","label":"Serving Spoons","href":"/categories/dining","imageSrc":"/images/categories/dining.jpg","imageAlt":"925 pure silver serving spoons"},{"id":"sub-dinner-thali","label":"Dinner Thali","href":"/categories/dining","imageSrc":"/images/categories/dining.jpg","imageAlt":"925 pure silver dinner thali"}]}]}',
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
  '{"subtitle":"Understanding 925 sterling silver, 990 and 999 fine silver, BIS hallmarking, and transparent live-rate pricing.","lastUpdated":"December 2026","body":"All Shri Gaajanmaa Silver jewellery is crafted in hallmarked 925 sterling silver (HSN 7113), while sacred pooja articles and heirloom dining tableware are offered in 925, 990, and 999 silver (HSN 7114). Every piece above the statutory threshold carries a BIS HUID hallmark verification record.","sections":[{"heading":"Purity Grades We Offer","paragraphs":["925 Sterling Silver contains 92.5% pure silver alloyed for durability in daily-wear rings, chains, bracelets, bangles, earrings, and anklets.","990 & 999 Fine Silver are reserved for sacred pooja articles, idols, deepams, kalash sets, and ceremonial silverware."],"bullets":["925 Sterling Silver — 92.5% purity (ornaments & everyday jewellery)","990 Pure Silver — 99.0% purity (pooja & gifting articles)","999 Fine Silver — 99.9% purity (ceremonial & temple silverware)"]},{"heading":"Transparent Live-Rate Pricing","paragraphs":["Every price displayed on shrigaajanmaasilver.com is calculated on our server using the current Indian landed silver benchmark multiplied by exact net silver weight, plus making charges, applicable stone charges, and 3% GST as specified on your tax invoice."]}]}',
  1,
  1767225600000
),
(
  'cms_jewellery_care',
  'jewellery-care',
  'PURITY_GUIDE',
  'Silver Jewellery Care',
  '{"subtitle":"Simple steps to preserve the natural lustre and finish of your sterling silver jewellery and pooja silverware.","lastUpdated":"December 2026","body":"Store your silver jewellery and pooja articles in an airtight pouch or soft cloth box away from direct moisture, perfumes, soaps, and harsh household chemicals. Gently wipe with a soft microfibre cloth after wear to preserve its natural shine.","sections":[{"heading":"Daily Wear & Storage","paragraphs":["Natural tarnishing occurs slowly when silver reacts with humidity or sulphur in the air. Proper storage keeps pieces bright for years."],"bullets":["Put jewellery on last — after perfumes, hairspray, and lotions have dried.","Remove silver rings, chains, and bracelets before swimming, bathing, or heavy workouts.","Store each piece separately in a zipped anti-tarnish pouch to avoid scratches."]},{"heading":"Cleaning & Showroom Polishing","paragraphs":["Clean lightly tarnished pieces with lukewarm water, mild soap, and a soft microfibre cloth. Pat completely dry before storing. For oxidised or stone-studded jewellery, avoid abrasive dips and visit our Gopalapatnam showroom for professional cleaning."]}]}',
  1,
  1767225600000
),
(
  'cms_about',
  'about',
  'POLICY_PAGE',
  'About Shri Gaajanmaa Silver',
  '{"subtitle":"Exclusive Silver Showroom — Wholesale & Retail, Gopalapatnam, Visakhapatnam.","lastUpdated":"December 2026","body":"Shri Gaajanmaa Silver is an exclusive silver showroom based in Gopalapatnam, Visakhapatnam, Andhra Pradesh, serving wholesale and retail customers across India. Led by proprietor Manveer Singh Dewal, we specialise in hallmarked 925 sterling silver jewellery (HSN 7113), sacred pooja essentials, and heirloom dining tableware (HSN 7114) with transparent live-rate pricing and GST tax invoicing.","sections":[{"heading":"Our Showroom & Heritage","paragraphs":["From delicate everyday chains, bangles, anklets, and rings to bridal jewellery, idols, deepams, kalash sets, and ceremonial dining platters, every item is weighed accurately and priced transparently against live Indian silver rates."],"bullets":["Trade Name: Shri Gaajanmaa Silver (Exclusive Silver Showroom — Wholesale & Retail)","Proprietor: Manveer Singh Dewal","Address: # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India","Phone: +91 93814 27180 · +91 91826 31432 · Shop: +91 76010 52297","Email: care@shrigaajanmaasilver.com · Instagram: @shreegajanmasilverpalace054"]},{"heading":"Online & In-Store Commitment","paragraphs":["Every online order is packed under tamper-evident security seals with weight verification and dispatched via insured logistics. Customers are always welcome to inspect pieces in person at our Visakhapatnam showroom or reach our support team directly by phone or email."]}]}',
  1,
  1767225600000
),
(
  'cms_policy_shipping',
  'policy-shipping',
  'POLICY_PAGE',
  'Shipping & Delivery Policy',
  '{"subtitle":"Insured pan-India dispatch with tamper-evident packaging and OTP-verified handover.","lastUpdated":"December 2026","body":"All online orders placed on shrigaajanmaasilver.com are dispatched from Shri Gaajanmaa Silver, # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh. Because silver is a precious metal, every parcel is fully insured in transit and packed with tamper-evident security seals.","sections":[{"heading":"Dispatch & Delivery Timelines","paragraphs":["In-stock silver jewellery, pooja articles, and silverware are quality-checked, weighed, hallmarked (where applicable), and dispatched within 2 to 4 business days of payment confirmation. Customised or bulk wholesale orders may require 5 to 10 business days, communicated prior to confirmation."],"bullets":["Metro & Andhra Pradesh / Telangana cities: 3 to 5 business days after dispatch","Rest of India serviceable pincodes: 5 to 8 business days after dispatch","International shipping: Currently India-only via insured domestic courier partners"]},{"heading":"Packaging, Tracking & Delivery Security","paragraphs":["Every parcel uses discreet, unbranded outer packaging with a tamper-evident seal and recorded pre-dispatch weight proof. A tracking link is emailed to you upon dispatch. High-value deliveries require recipient OTP verification at handover — please inspect the outer seal before accepting delivery and do not accept a visibly tampered package."]}]}',
  1,
  1767225600000
),
(
  'cms_policy_returns',
  'policy-returns',
  'POLICY_PAGE',
  'Returns, Cancellation & Refund Policy',
  '{"subtitle":"Transparent cancellation, 7-day return & exchange terms, and Razorpay refund timelines.","lastUpdated":"December 2026","body":"At Shri Gaajanmaa Silver, customer trust comes first. Because silver pricing fluctuates daily with bullion rates and jewellery requires hygiene and weight verification, all cancellations, returns, exchanges, and refunds follow the clear terms below.","sections":[{"heading":"Order Cancellation","paragraphs":["Orders may be cancelled before dispatch by emailing care@shrigaajanmaasilver.com or calling +91 93814 27180 / +91 76010 52297 with your order number. Once a parcel has been packed, sealed, and handed to the insured courier partner, it cannot be cancelled in transit and will follow the return policy upon delivery."]},{"heading":"7-Day Returns & Exchanges","paragraphs":["Eligible unused items may be returned or exchanged within 7 calendar days of delivery, subject to quality and weight verification at our Gopalapatnam showroom."],"bullets":["A continuous, unedited unboxing video clearly showing the intact tamper-evident seal and product is mandatory for transit-damage or missing-item claims.","Items must be unused, undamaged, with original tags, hallmark certificate, gift box, and GST invoice enclosed.","Customised, engraved, resized, or specially commissioned bulk wholesale orders are non-returnable unless received damaged or defective."]},{"heading":"Refund Processing Timeline (Razorpay)","paragraphs":["Once your returned parcel is received and passes weight, purity, and quality inspection (within 2 business days of receipt), approved refunds are initiated immediately to the original payment method via Razorpay. Funds typically reflect in your bank account, card statement, or UPI app within 5 to 7 business days depending on your bank."]}]}',
  1,
  1767225600000
),
(
  'cms_policy_privacy',
  'policy-privacy',
  'POLICY_PAGE',
  'Privacy Policy',
  '{"subtitle":"How Shri Gaajanmaa Silver collects, encrypts, and protects your personal data under Indian law (DPDP Act 2023).","lastUpdated":"December 2026","body":"Shri Gaajanmaa Silver respects your privacy and complies with India''s Information Technology Act, 2000 and Digital Personal Data Protection (DPDP) Act, 2023. This policy explains what information we collect when you browse shrigaajanmaasilver.com, place an order, or contact our Visakhapatnam showroom.","sections":[{"heading":"Information We Collect","paragraphs":["We collect only the information required to process, invoice, insure, and deliver your silver orders and provide customer support."],"bullets":["Contact & account details: name, email address, phone number, and login verification records","Delivery & invoicing details: shipping address, pincode, optional GSTIN, and PAN where required by Indian tax law for high-value precious metal purchases","Order & communication history: items purchased, tracking updates, return inspection records, and support emails"]},{"heading":"Payment Security & Data Protection","paragraphs":["Online payments are processed securely by RBI-authorised payment aggregators (Razorpay). We never store your credit/debit card numbers, CVV, UPI PIN, or net-banking passwords on our servers. Sensitive personal data such as addresses and PAN references are encrypted at rest with strict access controls."]},{"heading":"Grievance Officer & Data Requests","paragraphs":["We do not sell or rent your personal data to third parties. Data is shared strictly with essential service partners (payment gateway, insured courier, email delivery, and statutory tax authorities). To request access, correction, or deletion of your personal data, contact our Grievance Officer: Manveer Singh Dewal at care@shrigaajanmaasilver.com or +91 93814 27180."]}]}',
  1,
  1767225600000
),
(
  'cms_policy_terms',
  'policy-terms',
  'POLICY_PAGE',
  'Terms of Service',
  '{"subtitle":"Terms governing purchases, live-rate silver pricing, hallmarking, and jurisdiction for Shri Gaajanmaa Silver.","lastUpdated":"December 2026","body":"By accessing or placing an order on https://shrigaajanmaasilver.com, you agree to these Terms of Service with Shri Gaajanmaa Silver (# 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India).","sections":[{"heading":"Products, Weights & Live Silver Pricing","paragraphs":["All product prices are displayed in Indian Rupees (INR) inclusive of applicable taxes where indicated. Jewellery and silverware weights may have minor artisanal variance inherent to handcrafted silver; final billing and GST tax invoices (3% GST, HSN 7113 / 7114) reflect the verified net silver weight and rate snapshot locked at checkout."],"bullets":["Silver jewellery is crafted in 925 sterling silver; pooja and dining articles are crafted in 925, 990, or 999 silver as listed on the product page.","Orders are subject to stock availability and successful payment capture verified by our payment gateway.","Shri Gaajanmaa Silver reserves the right to cancel and fully refund any order affected by an obvious pricing error or stock exhaustion."]},{"heading":"Limitation of Liability & Intellectual Property","paragraphs":["All photographs, descriptions, designs, and brand assets on shrigaajanmaasilver.com belong to Shri Gaajanmaa Silver and may not be reproduced without written consent. Our liability for any order is limited to the invoice value paid for that order."]},{"heading":"Governing Law & Dispute Resolution","paragraphs":["These terms are governed by the laws of India. Any dispute arising out of online orders or showroom purchases shall be subject to the exclusive jurisdiction of the competent courts in Visakhapatnam, Andhra Pradesh."]}]}',
  1,
  1767225600000
),
(
  'cms_site_header',
  'site-header',
  'EDITORIAL_STORY',
  'Site Header Bar',
  '{"searchPlaceholder":"Search Products...","showSearch":true,"showAccount":true,"showWishlist":true,"showCart":true}',
  1,
  1767225600000
),
(
  'cms_site_footer',
  'site-footer',
  'EDITORIAL_STORY',
  'Site Footer',
  '{"brandName":"SHRI GAAJANMAA SILVER","brandNote":"Exclusive Silver Showroom · # 10-168, Gopalapatnam, Visakhapatnam - 530027 · +91 93814 27180 · care@shrigaajanmaasilver.com","legalText":"© 2026 Shri Gaajanmaa Silver. All rights reserved.","purityText":"925 Sterling Silver · Hallmarked","columns":[{"id":"col-shop","heading":"Shop","links":[{"label":"Collections","href":"/collections/all"},{"label":"Categories","href":"/categories/all"},{"label":"Best Sellers","href":"/collections/best-sellers"},{"label":"New Arrivals","href":"/collections/new-arrivals"}]},{"id":"col-guide","heading":"Guide","links":[{"label":"Silver Guide","href":"/silver-guide"},{"label":"Jewellery Care","href":"/jewellery-care"},{"label":"About Us","href":"/about"},{"label":"Contact Us","href":"/contact"}]},{"id":"col-policies","heading":"Policies","links":[{"label":"Shipping & Delivery","href":"/policies/shipping"},{"label":"Returns & Exchange","href":"/policies/returns"},{"label":"Privacy Policy","href":"/policies/privacy"},{"label":"Terms of Service","href":"/policies/terms"}]}]}',
  1,
  1767225600000
),
(
  'cms_site_contact',
  'site-contact',
  'POLICY_PAGE',
  'Showroom & Grievance Contact Card',
  '{"heading":"Shri Gaajanmaa Silver — Showroom & Grievance Contact","tradeName":"Shri Gaajanmaa Silver","tradeSubtitle":"Exclusive Silver Showroom (Wholesale & Retail)","proprietor":"Manveer Singh Dewal","address":"# 10-168, Beside Kumar Shirts, Main Road,\nGopalapatnam, Visakhapatnam - 530027,\nAndhra Pradesh, India","cellPhone":"+91 93814 27180","altPhone":"+91 91826 31432","shopPhone":"+91 76010 52297","email":"care@shrigaajanmaasilver.com","social":"Instagram: @shreegajanmasilverpalace054"}',
  1,
  1767225600000
),
(
  'cms_contact',
  'contact',
  'POLICY_PAGE',
  'Contact Us — Shri Gaajanmaa Silver',
  '{"subtitle":"Exclusive Silver Showroom — Wholesale & Retail · Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh.","lastUpdated":"December 2026","body":"Reach Shri Gaajanmaa Silver directly for online order support, wholesale & bulk silver enquiries, bridal & temple orders, returns, exchanges, or grievance resolution. Visit our Gopalapatnam showroom in Visakhapatnam or connect with us by phone or email.","sections":[{"heading":"Showroom Address & Direct Contact","paragraphs":["All online orders are dispatched from and inspected at our main showroom in Gopalapatnam, Visakhapatnam."],"bullets":["Trade Name: Shri Gaajanmaa Silver (Exclusive Silver Showroom — Wholesale & Retail)","Proprietor & Grievance Officer: Manveer Singh Dewal","Address: # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh, India","Cell: +91 93814 27180 · Alternate: +91 91826 31432 · Shop: +91 76010 52297","Email: care@shrigaajanmaasilver.com","Instagram: @shreegajanmasilverpalace054"]},{"heading":"Order Support, Wholesale & Grievance Redressal","paragraphs":["For order tracking, pre-dispatch cancellations, or 7-day return & exchange requests, please include your order number and email care@shrigaajanmaasilver.com or call +91 93814 27180 / +91 76010 52297.","For wholesale, wedding, temple, or corporate bulk silver enquiries, reach proprietor Manveer Singh Dewal directly at +91 93814 27180 or +91 91826 31432."]}]}',
  1,
  1767225600000
);
