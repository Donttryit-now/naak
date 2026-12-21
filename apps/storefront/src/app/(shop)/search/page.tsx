import type { Metadata } from "next";
import { SearchResultsSection } from "../../../features/search";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search | Silver Jewellery",
  description: "Search hallmarked 925 and 990 silver jewellery and silverware.",
};

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;
  return <SearchResultsSection query={q ?? ""} />;
}
