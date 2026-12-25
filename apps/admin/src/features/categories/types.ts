export interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  defaultHsnCode: string;
  returnWindowDays: number;
  isReturnable: boolean;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
}

export interface CollectionRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  heroMediaR2Key: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
}

export interface CategoryProductSummary {
  id: string;
  slug: string;
  title: string;
  categoryId: string;
  primaryCollectionId: string | null;
  purity: "925" | "990" | "999";
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  thumbnailR2Key: string | null;
  indicativePricePaise: number;
  onlineAvailableQty: number;
  attributes?: Record<string, unknown>;
  genders?: string[];
  occasions?: string[];
  variants: Array<{ skuCode: string }>;
}

export type ManagedGroupTarget =
  | { kind: "category"; id: string; slug: string; title: string; defaultHsnCode: string }
  | { kind: "collection"; id: string; slug: string; title: string }
  | { kind: "gender"; slug: string; title: string }
  | { kind: "occasion"; slug: string; title: string };
