import { resolveMediaUrl } from "../../lib/config/api";
import { fetchPublicContentMap } from "../../lib/server/dal/public/content";
import type {
    EditorialSplitViewModel,
    FeatureBannerViewModel,
    HeroSectionViewModel,
} from "./types";

function str(val: unknown, fallback: string): string {
    return typeof val === "string" && val.trim().length > 0 ? val : fallback;
}

export async function getHomeHeroContent(): Promise<HeroSectionViewModel> {
    const map = await fetchPublicContentMap();
    const p = map.get("home-hero")?.payload ?? {};
    return {
        id: "home-primary",
        heading: str(p.heading, "925 Sterling Silver Collection"),
        subheading: str(
            p.subheading,
            "Handcrafted silver jewellery for everyday elegance"
        ),
        ctaLabel: str(p.ctaLabel, "Shop Now"),
        ctaHref: str(p.ctaHref, "/collections/all"),
        imageSrc: resolveMediaUrl(
            typeof p.imageSrc === "string" ? p.imageSrc : null,
            "/images/hero-banner.jpg"
        ),
        imageAlt: str(
            p.imageAlt,
            "Handcrafted 925 sterling silver jewellery showcase"
        ),
    };
}


export async function getEditorialSplitContent(): Promise<EditorialSplitViewModel> {
    const defaults: EditorialSplitViewModel = {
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

    const map = await fetchPublicContentMap();
    const rawPanels = map.get("home-editorial-split")?.payload?.panels;
    if (!Array.isArray(rawPanels) || rawPanels.length === 0) {
        return defaults;
    }

    return {
        panels: defaults.panels.map((def, idx) => {
            const over = rawPanels[idx] as Record<string, unknown> | undefined;
            if (!over || typeof over !== "object") return def;
            return {
                id: str(over.id, def.id),
                heading: str(over.heading, def.heading),
                ctaLabel: str(over.ctaLabel, def.ctaLabel),
                ctaHref: str(over.ctaHref, def.ctaHref),
                imageSrc: resolveMediaUrl(
                    typeof over.imageSrc === "string" ? over.imageSrc : null,
                    def.imageSrc
                ),
                imageAlt: str(over.imageAlt, def.imageAlt),
            };
        }),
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
