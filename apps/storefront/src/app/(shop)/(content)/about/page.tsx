import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentArticleSection } from "../../../../features/content";
import { getContentArticleBySlug } from "../../../../features/content/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About Us & Contact | Shri Gaajanmaa Silver",
  description:
    "Shri Gaajanmaa Silver — Exclusive Silver Showroom (Wholesale & Retail), Gopalapatnam, Visakhapatnam - 530027.",
};

export default async function AboutPage() {
  const article = await getContentArticleBySlug("about");
  if (!article) {
    notFound();
  }
  return <ContentArticleSection article={article} />;
}

