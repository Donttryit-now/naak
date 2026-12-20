import { ApiClientError } from "@silver/api-client";
import {
  formatPurityLabel,
  formatWeightMg,
  resolveMediaUrl,
} from "../../../lib/config/api";
import { fetchPublicProductBySlug } from "../../../lib/server/dal/public/catalogue";
import type { ProductContentViewModel } from "../types";

export async function getProductContentBySlug(
  slug: string
): Promise<ProductContentViewModel | null> {
  try {
    const detail = await fetchPublicProductBySlug(slug);
    const primaryVariant = detail.variants[0];
    const weight = primaryVariant?.weight ?? detail.referenceWeight;

    const images =
      detail.media.length > 0
        ? detail.media.map((item) => ({
            id: item.id,
            src: resolveMediaUrl(item.r2Key800w || item.r2Key400w, "/images/hero-silver.jpg"),
            alt: item.altText || detail.title,
          }))
        : [
            {
              id: `${detail.id}-fallback`,
              src: "/images/hero-silver.jpg",
              alt: detail.title,
            },
          ];

    const tags = [`${detail.purity} Silver`, "Hallmarked"];
    if (detail.attributes.plating && detail.attributes.plating !== "NONE_RAW_SILVER") {
      tags.push(detail.attributes.plating.replace(/_/g, " "));
    }
    if (detail.attributes.occasion) {
      tags.push(...detail.attributes.occasion.slice(0, 2));
    }

    return {
      id: detail.id,
      slug: detail.slug,
      sku: primaryVariant?.skuCode ?? detail.slug.toUpperCase(),
      name: detail.title,
      description: detail.description,
      purityLabel: formatPurityLabel(detail.purity),
      hallmarkRef: `BIS ${detail.purity} Hallmarked (HSN ${detail.hsnCode})`,
      weights: {
        grossGrams: formatWeightMg(weight.grossMg),
        lessGrams: formatWeightMg(weight.lessMg),
        netGrams: formatWeightMg(weight.netMg),
      },
      sizeOptions: detail.variants.map((v) => v.sizeLabel ?? v.title),
      variants: detail.variants.map((v) => ({
        id: v.id,
        skuCode: v.skuCode,
        label: v.sizeLabel ?? v.title,
      })),
      categories: [detail.category.name],
      tags,
      images,
    };
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 404) {
      return null;
    }
    return null;
  }
}
