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
}

export interface ContentArticleSectionViewModel {
  slug: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  paragraphs: string[];
  sections: ContentArticleSubsectionViewModel[];
  showContactCard?: boolean;
}
