export type SilverPurity = "925" | "990" | "999";
export type MakingChargeMode = "FLAT_PAISE" | "PER_GRAM_PAISE" | "PERCENT_BPS";
export type ProductStatus = "ACTIVE" | "DRAFT" | "ARCHIVED";
export type ProductImageMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/avif";

export interface AdminProductVariantItem {
  id: string;
  skuCode: string;
  title: string;
  sizeLabel: string | null;
  grossWeightMg: number;
  lessWeightMg: number;
  netWeightMg: number;
  makingChargeOverridePaise: number | null;
  stoneChargePaise: number;
  isActive: boolean;
  availableQty: number;
  onlineAvailableQty: number;
  reservedQty: number;
}

export interface AdminProductMediaItem {
  id: string;
  r2Key400w: string;
  r2Key800w: string;
  r2Key1800w: string;
  altText: string;
  sortOrder: number;
}

export interface AdminProductItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  categoryId: string;
  primaryCollectionId: string | null;
  hsnCode: string;
  purity: SilverPurity;
  inventoryMode: "SKU_QUANTITY" | "TAGGED_PIECE";
  makingChargeMode: MakingChargeMode;
  makingChargeValue: number;
  stoneChargePaise: number;
  referenceGrossWeightMg: number;
  referenceLessWeightMg: number;
  referenceNetWeightMg: number;
  attributes?: Record<string, unknown>;
  genders?: string[];
  occasions?: string[];
  status: ProductStatus;
  thumbnailR2Key: string | null;
  indicativePricePaise: number;
  totalAvailableQty: number;
  onlineAvailableQty: number;
  inStock: boolean;
  variants: AdminProductVariantItem[];
  media: AdminProductMediaItem[];
  updatedAt: string;
}

export interface AdminCategoryOption {
  id: string;
  slug: string;
  name: string;
  defaultHsnCode: string;
}

export interface AdminCollectionOption {
  id: string;
  slug: string;
  title: string;
}
