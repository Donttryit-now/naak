export interface PricingCurrentRate {
  id: string;
  source: string;
  spotXagInrPaisePerTroyOz: number;
  appliedDutyBps: number;
  appliedSpreadBps: number;
  silver999PerGramPaise: number;
  silver990PerGramPaise: number;
  silver925PerGramPaise: number;
  isManualLock: boolean;
  lockedByStaffId: string | null;
  isFresh: boolean;
  effectiveFrom: string;
  validUntil: string;
  createdAt: string;
}

export interface PricingComplianceConfigRow {
  id: string;
  seller_legal_name: string;
  default_seller_gstin: string;
  default_seller_state_code: string;
  india_duty_bps: number;
  local_bullion_spread_bps: number;
  min_cost_floor_999_paise_per_gram: number;
  max_step_change_bps: number;
  max_feed_divergence_bps: number;
  max_cod_order_paise: number;
  pan_threshold_paise: number;
  max_cash_tender_paise: number;
  hallmark_mandatory_weight_mg: number;
  updated_at_ms?: number;
}

export interface TaxScheduleRow {
  id: string;
  hsn_code: string;
  supply_kind: "GOODS" | "JOB_WORK" | "SHIPPING";
  cgst_bps: number;
  sgst_bps: number;
  igst_bps: number;
  effective_from_ms: number;
  effective_until_ms: number | null;
  description: string;
}

export interface RateSnapshotHistoryRow {
  id: string;
  source: string;
  spot_xag_inr_paise_per_troy_oz: number;
  applied_duty_bps: number;
  applied_spread_bps: number;
  silver_999_paise_per_gram: number;
  silver_990_paise_per_gram: number;
  silver_925_paise_per_gram: number;
  is_manual_lock: number;
  locked_by_staff_id: string | null;
  effective_from_ms: number;
  valid_until_ms: number;
  created_at_ms: number;
}

export interface RateAnomalyRow {
  id: string;
  feed_source: string;
  anomaly_kind: string;
  observed_999_paise_per_gram: number | null;
  reference_999_paise_per_gram: number | null;
  deviation_bps: number | null;
  details_json: string;
  quarantined_for_admin: number;
  resolved_by_staff_id: string | null;
  created_at_ms: number;
}

export interface AdminPricingOverviewResponse {
  generatedAt: string;
  currentRate: PricingCurrentRate | null;
  config: PricingComplianceConfigRow | null;
  taxSchedules: TaxScheduleRow[];
  snapshots: RateSnapshotHistoryRow[];
  anomalies: RateAnomalyRow[];
  feedStatus: {
    primaryConfigured: boolean;
    secondaryEnabled: boolean;
    minIntervalMs: number;
  };
  isOwner: boolean;
}

export interface SpotSyncResponse {
  published: boolean;
  skipped: boolean;
  snapshotId: string | null;
  anomalyKinds: string[];
  observed999PaisePerGram?: number | null;
}
