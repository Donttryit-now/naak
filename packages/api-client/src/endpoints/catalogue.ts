import type {
  CatalogueProductListQuery,
  CategoryListResponse,
  CollectionListResponse,
  ProductCardPageResponse,
  ProductDetailResponse,
} from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function listCategories(
  config: ApiClientConfig
): Promise<ApiResponse<CategoryListResponse>> {
  return apiRequest<CategoryListResponse>("/v1/catalogue/categories", config);
}

export function listCollections(
  config: ApiClientConfig
): Promise<ApiResponse<CollectionListResponse>> {
  return apiRequest<CollectionListResponse>("/v1/catalogue/collections", config);
}

export function listProducts(
  config: ApiClientConfig,
  query: Partial<CatalogueProductListQuery> = {}
): Promise<ApiResponse<ProductCardPageResponse>> {
  const params = new URLSearchParams();
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.categoryId) params.set("categoryId", query.categoryId);
  if (query.collectionId) params.set("collectionId", query.collectionId);
  if (query.purity) params.set("purity", query.purity);
  const qs = params.toString();
  return apiRequest<ProductCardPageResponse>(
    `/v1/catalogue/products${qs ? `?${qs}` : ""}`,
    config
  );
}

export function getProductDetail(
  config: ApiClientConfig,
  slug: string
): Promise<ApiResponse<ProductDetailResponse>> {
  return apiRequest<ProductDetailResponse>(
    `/v1/catalogue/products/${encodeURIComponent(slug)}`,
    config
  );
}
