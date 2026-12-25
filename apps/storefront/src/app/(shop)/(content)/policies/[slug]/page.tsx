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

const VALID_SLUG_RE = /^[a-z0-9-]+$/;

interface PolicyPageProps {
  params: Promise<{ slug: string }>;
}

async function resolvePolicyArticle(slug: string) {
  if (!VALID_SLUG_RE.test(slug)) {
    return null;
  }
  const primarySlug =
    POLICY_SLUGS[slug] ?? (slug.startsWith("policy-") ? slug : `policy-${slug}`);
  const article = await getContentArticleBySlug(primarySlug);
  if (article) {
    return article;
  }
  if (primarySlug !== slug) {
    return getContentArticleBySlug(slug);
  }
  return null;
}

export async function generateMetadata({
  params,
}: PolicyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await resolvePolicyArticle(slug);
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
  const article = await resolvePolicyArticle(slug);
  if (!article) {
    notFound();
  }
  return <ContentArticleSection article={article} />;
}

