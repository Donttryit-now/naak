export interface InventoryBalanceRow {
  id: string;
  variant_id: string;
  store_id: string;
  available_qty: number;
  reserved_qty: number;
  quarantine_qty: number;
  sold_qty?: number;
  updated_at_ms?: number;
  sku_code: string;
  variant_title: string;
  size_label: string;
  product_slug?: string;
  product_title: string;
  purity: string;
  product_status?: string;
  inventory_mode?: "SKU_QUANTITY" | "TAGGED_PIECE";
  store_code: string;
  store_name: string;
  is_online_warehouse?: number;
  store_is_active?: number;
}

export interface InventoryStoreRow {
  id: string;
  code: string;
  name: string;
  gstin?: string;
  state_code?: string;
  pincode?: string;
  address_json?: string;
  is_online_warehouse: number;
  is_pos_enabled: number;
  is_active: number;
}

export interface InventoryVariantOption {
  id: string;
  product_id?: string;
  sku_code: string;
  title: string;
  size_label: string;
  product_slug?: string;
  product_title: string;
  purity: string;
  product_status?: string;
  inventory_mode?: "SKU_QUANTITY" | "TAGGED_PIECE";
}

export interface InventoryOverviewData {
  balances: InventoryBalanceRow[];
  stores: InventoryStoreRow[];
  variants: InventoryVariantOption[];
}

export type StockMatrixFilter =
  | "ALL"
  | "ONLINE"
  | "LOW"
  | "OUT"
  | "RESERVED"
  | "QUARANTINE"
  | "TAGGED";
