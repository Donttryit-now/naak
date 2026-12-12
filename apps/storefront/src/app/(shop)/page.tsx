import {
    BestSellersSection,
    GiftByRelationSection,
    ShopByCategorySection,
} from "../../features/catalogue";
import {
  getBestSellersData,
  getExploreCollectionData,
  getGiftByRelationData,
  getNewArrivalsData,
  getShopByCategoryData,
} from "../../features/catalogue/server";
import {
    EditorialSplitSection,
    HeroSection,
} from "../../features/content";
import {
    getEditorialSplitContent,
    getHomeHeroContent,
} from "../../features/content/server";

export default async function HomePage() {
  const [
    hero,
    categoryData,
    bestSellersData,
    editorialSplitData,
    newArrivalsData,
    giftByRelationData,
    exploreCollectionData,
  ] = await Promise.all([
    getHomeHeroContent(),
    getShopByCategoryData(),
    getBestSellersData(),
    getEditorialSplitContent(),
    getNewArrivalsData(),
    getGiftByRelationData(),
    getExploreCollectionData(),
  ]);

  return (
    <>
      <HeroSection hero={hero} />
      <ShopByCategorySection data={categoryData} />
      <BestSellersSection data={bestSellersData} />
      <EditorialSplitSection data={editorialSplitData} />
      <BestSellersSection data={newArrivalsData} />
      <GiftByRelationSection data={giftByRelationData} />
      <BestSellersSection data={exploreCollectionData} />
    </>
  );
}
