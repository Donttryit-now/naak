import type {
  CmsBlocksQuery,
  CmsContentBlockDto,
  CmsContentBlockListResponse,
} from "@silver/api-contracts";
import { apiRequest, type ApiClientConfig, type ApiResponse } from "../core/client";

export function listContentBlocks(
  config: ApiClientConfig,
  query: Partial<CmsBlocksQuery> = {}
): Promise<ApiResponse<CmsContentBlockListResponse>> {
  const params = new URLSearchParams();
  if (query.sectionType) params.set("sectionType", query.sectionType);
  const qs = params.toString();
  return apiRequest<CmsContentBlockListResponse>(
    `/v1/content/blocks${qs ? `?${qs}` : ""}`,
    config
  );
}

export function getContentBlockBySlug(
  config: ApiClientConfig,
  slug: string
): Promise<ApiResponse<CmsContentBlockDto>> {
  return apiRequest<CmsContentBlockDto>(
    `/v1/content/blocks/${encodeURIComponent(slug)}`,
    config
  );
}
