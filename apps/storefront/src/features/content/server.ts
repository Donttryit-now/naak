import type {
  EditorialSplitViewModel,
  FeatureBannerViewModel,
  HeroSectionViewModel,
} from "./types";

export async function getHomeHeroContent(): Promise<HeroSectionViewModel> {
    return {
        id: "home-primary",
        heading: "925 Sterling Silver Collection",
        subheading: "Handcrafted silver jewellery for everyday elegance",
        ctaLabel: "Shop Now",
        ctaHref: "/collections/all",
        imageSrc: "/images/hero-silver.jpg",
        imageAlt: "Handcrafted 925 sterling silver jewellery showcase",
    };
}


export async function getEditorialSplitContent(): Promise<EditorialSplitViewModel> {
    return {
        panels: [
            {
                id: "statement-pieces",
                heading: "Statement Pieces",
                ctaLabel: "Shop",
                ctaHref: "/collections/statement-pieces",
                imageSrc: "/images/hero-silver.jpg",
                imageAlt: "Statement 925 sterling silver rings and bracelets",
            },
            {
                id: "everyday-essentials",
                heading: "Everyday Essentials",
                ctaLabel: "Shop",
                ctaHref: "/collections/everyday-essentials",
                imageSrc: "/images/hero-silver.jpg",
                imageAlt: "Everyday 925 sterling silver earrings",
            },
        ],
    };
}

export async function getAllProductsBannerContent(): Promise<FeatureBannerViewModel> {
  return {
    id: "all-products",
    heading: "All Products",
    ctaLabel: "Shop All",
    ctaAriaLabel: "Shop all products",
    ctaHref: "/collections/all",
    imageSrc: "/images/hero-silver.jpg",
    imageAlt: "925 sterling silver rings collection",
  };
}
