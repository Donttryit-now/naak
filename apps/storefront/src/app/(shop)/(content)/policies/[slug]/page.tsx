import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentArticleSection } from "../../../../../features/content";
import { getContentArticleBySlug } from "../../../../../features/content/server";

export const dynamic = "force-dynamic";

const POLICY_SLUGS: Record<string, string> = {
  shipping: "policy-shipping",
  returns: "policy-returns",
  privacy: "policy-privacy",
  terms: "policy-terms",
};

interface PolicyPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PolicyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const cmsSlug = POLICY_SLUGS[slug];
  if (!cmsSlug) {
    return { title: "Policy Not Found | Shri Gaajanmaa Silver" };
  }
  const article = await getContentArticleBySlug(cmsSlug);
  if (!article) {
    return { title: "Policy Not Found | Shri Gaajanmaa Silver" };
  }
  return {
    title: `${article.title} | Shri Gaajanmaa Silver`,
    description: article.subtitle,
  };
}

export default async function PolicyPage({ params }: PolicyPageProps) {
  const { slug } = await params;
  const cmsSlug = POLICY_SLUGS[slug];
  if (!cmsSlug) {
    notFound();
  }
  const article = await getContentArticleBySlug(cmsSlug);
  if (!article) {
    notFound();
  }
  return <ContentArticleSection article={article} />;
}

