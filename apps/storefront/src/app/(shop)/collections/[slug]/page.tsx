import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryListingSection } from "../../../../features/catalogue";
import { getCollectionPageData } from "../../../../features/catalogue/server";

export const dynamic = "force-dynamic";

interface CollectionPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCollectionPageData(slug);
  if (!data) {
    return { title: "Collection Not Found | Silver Jewellery" };
  }
  return {
    title: `${data.title} | Silver Jewellery`,
    description: `Explore our ${data.title} crafted in hallmarked silver.`,
  };
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  const { slug } = await params;
  const data = await getCollectionPageData(slug);
  if (!data) {
    notFound();
  }
  return <CategoryListingSection data={data} />;
}
