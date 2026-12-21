import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentArticleSection } from "../../../../features/content";
import { getContentArticleBySlug } from "../../../../features/content/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Silver Purity & Hallmark Guide | Shri Gaajanmaa Silver",
  description:
    "Learn about 925 sterling silver, 990 and 999 fine silver, BIS hallmarking, and transparent live-rate pricing.",
};

export default async function SilverGuidePage() {
  const article = await getContentArticleBySlug("silver-guide");
  if (!article) {
    notFound();
  }
  return <ContentArticleSection article={article} />;
}

