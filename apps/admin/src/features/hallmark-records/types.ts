export interface TaggedPieceRow {
  id: string;
  barcode_tag: string;
  product_id: string;
  variant_id: string;
  store_id: string;
  product_title: string;
  sku_code: string;
  store_name: string;
  purity: "925" | "990" | "999";
  gross_weight_mg: number;
  less_weight_mg: number;
  net_weight_mg: number;
  supplier_cost_paise: number;
  warehouse_bin_code: string | null;
  status: "available" | "reserved" | "sold" | "returned_quarantine" | "written_off";
  sold_order_id: string | null;
  huid_code: string | null;
  bis_assay_centre_name: string | null;
  bis_licence_no: string | null;
  certified_purity: string | null;
  certificate_r2_key: string | null;
  hallmarked_at_ms: number | null;
  created_at_ms: number;
  updated_at_ms: number;
}

export interface TaggedPieceVariantOption {
  id: string;
  product_id: string;
  sku_code: string;
  title: string;
  product_title: string;
  purity: "925" | "990" | "999";
  inventory_mode: "TAGGED_PIECE" | "SKU_QUANTITY";
}

export interface HallmarkStoreOption {
  id: string;
  code: string;
  name: string;
  is_active: number;
}

export interface HallmarkPolicyInfo {
  policy: "OPTIONAL" | "MANDATORY_ABOVE_WEIGHT_MG" | "MANDATORY_ALL_925";
  mandatoryWeightMg: number;
}

export interface PieceStatsSummary {
  total: number;
  available: number;
  reserved: number;
  sold: number;
  quarantine: number;
  writtenOff: number;
  hallmarked: number;
  pendingHallmark: number;
}

export interface HallmarkInventoryOverviewResponse {
  pieces: TaggedPieceRow[];
  variants: TaggedPieceVariantOption[];
  stores: HallmarkStoreOption[];
  hallmarkPolicy?: HallmarkPolicyInfo;
  pieceStats?: PieceStatsSummary;
}
