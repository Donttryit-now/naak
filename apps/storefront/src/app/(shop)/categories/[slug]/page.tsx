import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryListingSection } from "../../../../features/catalogue";
import { getCategoryPageData } from "../../../../features/catalogue/server";

export const dynamic = "force-dynamic";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCategoryPageData(slug);

  if (!data) {
    return {
      title: "Category Not Found | Silver Jewellery",
    };
  }

  return {
    title: `${data.title} | Silver Jewellery`,
    description: `Explore handcrafted 925 sterling silver ${data.title.toLowerCase()} pieces.`,
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const categoryData = await getCategoryPageData(slug);

  if (!categoryData) {
    notFound();
  }

  return <CategoryListingSection data={categoryData} />;
}
