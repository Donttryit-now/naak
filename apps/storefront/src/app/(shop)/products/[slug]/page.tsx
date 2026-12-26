import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  BestSellersSection,
  RecentlyViewedSection,
  type BestSellerProductViewModel,
} from "../../../../features/catalogue";
import { getSimilarProductsData } from "../../../../features/catalogue/server";
import { ProductDetailSection } from "../../../../features/product-detail";
import {
  getProductContentBySlug,
  getProductPriceAndAvailability,
} from "../../../../features/product-detail/server";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductContentBySlug(slug);

  if (!product) {
    return {
      title: "Product Not Found | Shri Gaajanmaa Silver",
    };
  }

  return {
    title: `${product.name} | Shri Gaajanmaa Silver`,
    description: product.description,
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const [product, pricing] = await Promise.all([
    getProductContentBySlug(slug),
    getProductPriceAndAvailability(slug),
  ]);

  if (!product) {
    notFound();
  }

  const similarProducts = await getSimilarProductsData(
    product.slug,
    product.categories[0]
  );

  const currentProductCard: BestSellerProductViewModel = {
    id: product.id,
    productId: product.id,
    defaultVariantId: product.variants[0]?.id,
    slug: product.slug,
    name: product.name,
    formattedPrice: pricing?.formattedPrice ?? "",
    imageSrc: product.images[0]?.src ?? "/images/hero-silver.jpg",
    imageAlt: product.images[0]?.alt ?? product.name,
    href: `/products/${product.slug}`,
    availability: pricing?.availabilityLabel,
    categories: product.categories,
    tags: product.tags,
  };

  return (
    <>
      <ProductDetailSection product={product} />
      <BestSellersSection data={similarProducts} />
      <RecentlyViewedSection currentProduct={currentProductCard} />
    </>
  );
}
