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
        imageSrc: "/images/hero-banner.jpg",
        imageAlt: "Handcrafted 925 sterling silver jewellery showcase",
    };
}


export async function getEditorialSplitContent(): Promise<EditorialSplitViewModel> {
    return {
        panels: [
            {
                id: "divine-collection",
                heading: "Divine Collection",
                ctaLabel: "Shop",
                ctaHref: "/collections/divine-collection",
                imageSrc: "/images/divine-collection.jpg",
                imageAlt: "Divine 925 pure silver sacred idols and pooja collection",
            },
            {
                id: "silver-jewellery-edit",
                heading: "Silver Jewellery Edit",
                ctaLabel: "Shop",
                ctaHref: "/collections/silver-jewellery-edit",
                imageSrc: "/images/silver-jewellery-edit.jpg",
                imageAlt: "Curated 925 sterling silver jewellery edit",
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
