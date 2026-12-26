import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentArticleSection } from "../../../../features/content";
import { getContentArticleBySlug } from "../../../../features/content/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact Us | Shri Gaajanmaa Silver",
  description:
    "Contact Shri Gaajanmaa Silver at # 10-168, Beside Kumar Shirts, Main Road, Gopalapatnam, Visakhapatnam - 530027, Andhra Pradesh. Phone: +91 93814 27180 · Email: care@shrigaajanmaasilver.com.",
};

export default async function ContactPage() {
  const article = await getContentArticleBySlug("contact");
  if (!article) {
    notFound();
  }
  return <ContentArticleSection article={article} />;
}
