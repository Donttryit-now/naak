import type { MetadataRoute } from "next";
import {
  fetchAllPublicProducts,
  fetchPublicCategories,
  fetchPublicCollections,
} from "../lib/server/dal/public/catalogue";
import { SITE_ORIGIN } from "../lib/server/llms-content";

export const dynamic = "force-dynamic";

const STATIC_ROUTES: ReadonlyArray<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "/", changeFrequency: "daily", priority: 1.0 },
  { path: "/collections/all", changeFrequency: "daily", priority: 0.9 },
  { path: "/categories/all", changeFrequency: "daily", priority: 0.9 },
  { path: "/collections/best-sellers", changeFrequency: "daily", priority: 0.85 },
  { path: "/collections/new-arrivals", changeFrequency: "daily", priority: 0.85 },
  { path: "/categories/women", changeFrequency: "weekly", priority: 0.75 },
  { path: "/categories/men", changeFrequency: "weekly", priority: 0.75 },
  { path: "/categories/kids", changeFrequency: "weekly", priority: 0.7 },
  { path: "/categories/marriages", changeFrequency: "weekly", priority: 0.75 },
  { path: "/categories/housewarming", changeFrequency: "weekly", priority: 0.75 },
  { path: "/categories/festivals", changeFrequency: "weekly", priority: 0.75 },
  { path: "/about", changeFrequency: "monthly", priority: 0.8 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.8 },
  { path: "/silver-guide", changeFrequency: "monthly", priority: 0.8 },
  { path: "/jewellery-care", changeFrequency: "monthly", priority: 0.7 },
  { path: "/policies/shipping", changeFrequency: "monthly", priority: 0.6 },
  { path: "/policies/returns", changeFrequency: "monthly", priority: 0.6 },
  { path: "/policies/privacy", changeFrequency: "yearly", priority: 0.4 },
  { path: "/policies/terms", changeFrequency: "yearly", priority: 0.4 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];

  const pushEntry = (
    path: string,
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"],
    priority: number,
    lastModified: Date = now
  ) => {
    const url = `${SITE_ORIGIN}${path}`;
    if (seen.has(url)) {
      return;
    }
    seen.add(url);
    entries.push({ url, lastModified, changeFrequency, priority });
  };

  for (const route of STATIC_ROUTES) {
    pushEntry(route.path, route.changeFrequency, route.priority);
  }

  const [catResult, colResult, prodResult] = await Promise.allSettled([
    fetchPublicCategories(),
    fetchPublicCollections(),
    fetchAllPublicProducts(),
  ]);

  if (catResult.status === "fulfilled") {
    for (const cat of catResult.value.items) {
      pushEntry(`/categories/${cat.slug}`, "weekly", 0.8);
    }
  }

  if (colResult.status === "fulfilled") {
    for (const col of colResult.value.items) {
      pushEntry(`/collections/${col.slug}`, "weekly", 0.8);
    }
  }

  if (prodResult.status === "fulfilled") {
    for (const product of prodResult.value) {
      const parsedDate = Date.parse(product.publishedAt);
      const lastMod = Number.isNaN(parsedDate) ? now : new Date(parsedDate);
      pushEntry(`/products/${product.slug}`, "daily", 0.85, lastMod);
    }
  }

  return entries;
}
