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
