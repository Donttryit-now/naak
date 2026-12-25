export interface HeroSectionViewModel {
    id: string;
    heading: string;
    subheading?: string;
    ctaLabel?: string;
    ctaHref?: string;
    imageSrc: string;
    imageAlt: string;
}


export interface EditorialSplitPanelViewModel {
    id: string;
    heading: string;
    ctaLabel: string;
    ctaHref: string;
    imageSrc: string;
    imageAlt: string;
}

export interface EditorialSplitViewModel {
    panels: EditorialSplitPanelViewModel[];
}

export interface FeatureBannerViewModel {
  id: string;
  heading: string;
  ctaLabel: string;
  ctaAriaLabel?: string;
  ctaHref: string;
  imageSrc: string;
  imageAlt: string;
}

export interface ContentArticleSubsectionViewModel {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  imageSrc?: string;
  imageAlt?: string;
}

export interface ContentArticleRelatedLink {
  href: string;
  label: string;
}

export interface SiteContactCardViewModel {
  heading: string;
  tradeName: string;
  tradeSubtitle: string;
  proprietor: string;
  addressLines: string[];
  cellPhone: string;
  altPhone: string;
  shopPhone: string;
  email: string;
  social: string;
}

export interface ContentArticleSectionViewModel {
  slug: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  heroImageSrc?: string;
  heroImageAlt?: string;
  paragraphs: string[];
  sections: ContentArticleSubsectionViewModel[];
  showContactCard?: boolean;
  contactCard?: SiteContactCardViewModel;
  relatedLinks?: ContentArticleRelatedLink[];
}

export interface AnnouncementBarViewModel {
  text: string;
  href?: string;
}

export type HomeSectionKind =
  | "hero"
  | "categories"
  | "product-shelf"
  | "editorial-split"
  | "gender"
  | "occasion"
  | "feature-banner"
  | "showcase-grid";

export type HomeProductShelfKey = "bestSellers" | "newArrivals" | "explore";

export interface HomeLayoutSectionEntry {
  id: string;
  kind: HomeSectionKind;
  slug: string;
  label: string;
  visible: boolean;
  shelfKey?: HomeProductShelfKey;
}

export interface SiteHeaderConfig {
  searchPlaceholder: string;
  showSearch: boolean;
  showAccount: boolean;
  showWishlist: boolean;
  showCart: boolean;
}

export interface SiteFooterLink {
  label: string;
  href: string;
}

export interface SiteFooterColumn {
  id: string;
  heading: string;
  links: SiteFooterLink[];
}

export interface SiteFooterConfig {
  brandName: string;
  brandNote: string;
  legalText: string;
  purityText: string;
  columns: SiteFooterColumn[];
}

export interface SiteChromeViewModel {
  header: SiteHeaderConfig;
  footer: SiteFooterConfig;
}
