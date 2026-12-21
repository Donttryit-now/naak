import {
    BestSellersSection,
    ShopByCategorySection,
    ShopByGenderSection,
    ShopByOccasionSection,
} from "../../features/catalogue";
import {
  getBestSellersData,
  getExploreCollectionData,
  getNewArrivalsData,
  getShopByCategoryData,
  getShopByGenderData,
  getShopByOccasionData,
} from "../../features/catalogue/server";
import {
    EditorialSplitSection,
    HeroSection,
} from "../../features/content";
import {
    getEditorialSplitContent,
    getHomeHeroContent,
} from "../../features/content/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [
    hero,
    categoryData,
    bestSellersData,
    editorialSplitData,
    newArrivalsData,
    shopByGenderData,
    shopByOccasionData,
    exploreCollectionData,
  ] = await Promise.all([
    getHomeHeroContent(),
    getShopByCategoryData(),
    getBestSellersData(),
    getEditorialSplitContent(),
    getNewArrivalsData(),
    getShopByGenderData(),
    getShopByOccasionData(),
    getExploreCollectionData(),
  ]);

  return (
    <>
      <HeroSection hero={hero} />
      <ShopByCategorySection data={categoryData} />
      <BestSellersSection data={bestSellersData} />
      <EditorialSplitSection data={editorialSplitData} />
      <BestSellersSection data={newArrivalsData} />
      <ShopByGenderSection data={shopByGenderData} />
      <ShopByOccasionSection data={shopByOccasionData} />
      <BestSellersSection data={exploreCollectionData} />
    </>
  );
}
