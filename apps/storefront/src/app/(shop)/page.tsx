import type { ReactNode } from "react";
import {
  BestSellersSection,
  ShopByCategorySection,
  ShopByGenderSection,
  ShopByOccasionSection,
} from "../../features/catalogue";
import {
  getCustomProductShelfData,
  getShopByCategorySectionData,
  getShopByGenderSectionData,
  getShopByOccasionSectionData,
  getShowcaseGridData,
} from "../../features/catalogue/server";
import {
  AnnouncementBarSection,
  EditorialSplitSection,
  FeatureBannerSection,
  HeroSection,
  type HomeLayoutSectionEntry,
} from "../../features/content";
import {
  getEditorialSplitBySlug,
  getFeatureBannerBySlug,
  getHeroSectionBySlug,
  getHomeAnnouncementContent,
  getHomeLayoutConfig,
} from "../../features/content/server";
import { fetchPublicContentMap } from "../../lib/server/dal/public/content";

export const dynamic = "force-dynamic";

async function resolveSectionNode(
  entry: HomeLayoutSectionEntry,
  contentMap: Awaited<ReturnType<typeof fetchPublicContentMap>>,
  useHeroH1: boolean
): Promise<ReactNode> {
  switch (entry.kind) {
    case "hero": {
      const hero = await getHeroSectionBySlug(entry.slug, contentMap);
      if (!hero) return null;
      if (useHeroH1) {
        return <HeroSection key={entry.id} hero={hero} />;
      }
      return (
        <FeatureBannerSection
          key={entry.id}
          data={{
            id: entry.id,
            heading: hero.heading,
            ctaLabel: hero.ctaLabel ?? "Shop Now",
            ctaHref: hero.ctaHref ?? "/collections/all",
            imageSrc: hero.imageSrc,
            imageAlt: hero.imageAlt,
          }}
        />
      );
    }
    case "feature-banner": {
      const banner = await getFeatureBannerBySlug(entry.slug, contentMap);
      return banner ? <FeatureBannerSection key={entry.id} data={banner} /> : null;
    }
    case "editorial-split": {
      const split = await getEditorialSplitBySlug(entry.slug, contentMap);
      return split ? <EditorialSplitSection key={entry.id} data={split} /> : null;
    }
    case "categories": {
      const data = await getShopByCategorySectionData(entry.slug, contentMap);
      return data ? <ShopByCategorySection key={entry.id} data={data} /> : null;
    }
    case "gender": {
      const data = await getShopByGenderSectionData(entry.slug, contentMap);
      return data ? <ShopByGenderSection key={entry.id} data={data} /> : null;
    }
    case "occasion": {
      const data = await getShopByOccasionSectionData(entry.slug, contentMap);
      return data ? <ShopByOccasionSection key={entry.id} data={data} /> : null;
    }
    case "showcase-grid": {
      const data = await getShowcaseGridData(entry.slug, contentMap);
      return data ? (
        <ShopByOccasionSection
          key={entry.id}
          data={data}
          sectionId={entry.id}
        />
      ) : null;
    }
    case "product-shelf": {
      const data = await getCustomProductShelfData(
        entry.slug,
        entry.shelfKey,
        contentMap
      );
      return data ? <BestSellersSection key={entry.id} data={data} /> : null;
    }
    default:
      return null;
  }
}

export default async function HomePage() {
  const contentMap = await fetchPublicContentMap();
  const [announcement, layoutSections] = await Promise.all([
    getHomeAnnouncementContent(contentMap),
    getHomeLayoutConfig(contentMap),
  ]);

  const visibleSections = layoutSections.filter((s) => s.visible);
  let heroH1Assigned = false;

  const renderedSections = await Promise.all(
    visibleSections.map((entry) => {
      const isFirstHero = entry.kind === "hero" && !heroH1Assigned;
      if (isFirstHero) {
        heroH1Assigned = true;
      }
      return resolveSectionNode(entry, contentMap, isFirstHero);
    })
  );

  return (
    <>
      <AnnouncementBarSection data={announcement} />
      {renderedSections}
    </>
  );
}
