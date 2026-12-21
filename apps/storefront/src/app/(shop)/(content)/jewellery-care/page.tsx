import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentArticleSection } from "../../../../features/content";
import { getContentArticleBySlug } from "../../../../features/content/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Silver Jewellery Care | Shri Gaajanmaa Silver",
  description:
    "Care and storage tips to preserve the natural shine of your 925 sterling silver jewellery and pooja silverware.",
};

export default async function JewelleryCarePage() {
  const article = await getContentArticleBySlug("jewellery-care");
  if (!article) {
    notFound();
  }
  return <ContentArticleSection article={article} />;
}

