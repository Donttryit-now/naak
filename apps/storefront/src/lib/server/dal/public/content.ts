import { getContentBlockBySlug, listContentBlocks } from "@silver/api-client";
import type {
  CmsBlocksQuery,
  CmsContentBlockDto,
  CmsContentBlockListResponse,
} from "@silver/api-contracts";
import { createPublicApiConfig } from "../../../config/api";

export async function fetchContentBlocks(
  query: Partial<CmsBlocksQuery> = {}
): Promise<CmsContentBlockListResponse> {
  const res = await listContentBlocks(
    createPublicApiConfig({ cache: "no-store" }),
    query
  );
  return res.data;
}

export async function fetchContentBlockBySlug(
  slug: string
): Promise<CmsContentBlockDto> {
  const res = await getContentBlockBySlug(
    createPublicApiConfig({ cache: "no-store" }),
    slug
  );
  return res.data;
}

export async function fetchPublicContentMap(): Promise<
  Map<string, CmsContentBlockDto>
> {
  try {
    const res = await fetchContentBlocks();
    const map = new Map<string, CmsContentBlockDto>();
    for (const item of res.items) {
      map.set(item.slug, item);
    }
    return map;
  } catch {
    return new Map<string, CmsContentBlockDto>();
  }
}
