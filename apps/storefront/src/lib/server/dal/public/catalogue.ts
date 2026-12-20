import {
  getProductDetail,
  listCategories,
  listCollections,
  listProducts,
} from "@silver/api-client";
import type {
  CatalogueProductListQuery,
  CategoryListResponse,
  CollectionListResponse,
  ProductCard,
  ProductCardPageResponse,
  ProductDetailResponse,
} from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";

export async function fetchPublicCategories(): Promise<CategoryListResponse> {
  const res = await listCategories(
    createPublicApiConfig({ cache: "no-store" })
  );
  return res.data;
}

export async function fetchPublicCollections(): Promise<CollectionListResponse> {
  const res = await listCollections(
    createPublicApiConfig({ cache: "no-store" })
  );
  return res.data;
}

export async function fetchPublicProducts(
  query: Partial<CatalogueProductListQuery> = {}
): Promise<ProductCardPageResponse> {
  const res = await listProducts(
    createPublicApiConfig({ cache: "no-store" }),
    query
  );
  return res.data;
}

export async function fetchAllPublicProducts(
  filter: Omit<Partial<CatalogueProductListQuery>, "cursor" | "limit"> = {}
): Promise<ProductCard[]> {
  const items: ProductCard[] = [];
  let cursor: string | undefined;

  for (let page = 0; page < 5; page += 1) {
    const res = await fetchPublicProducts({
      ...filter,
      limit: 50,
      cursor,
    });
    items.push(...res.items);
    if (!res.hasMore || !res.nextCursor) {
      break;
    }
    cursor = res.nextCursor;
  }

  return items;
}

export async function fetchPublicProductBySlug(
  slug: string
): Promise<ProductDetailResponse> {
  const res = await getProductDetail(
    createPublicApiConfig({ cache: "no-store" }),
    slug
  );
  return res.data;
}
