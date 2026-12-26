export interface AdminReturnRow {
  id: string;
  order_id: string;
  order_line_id: string;
  order_number: string | null;
  gst_invoice_number: string | null;
  item_title: string | null;
  line_total_paise: number | null;
  return_channel: string;
  receiving_store_id: string;
  quantity: number;
  reason_code: string;
  customer_note: string | null;
  approval_status: "PENDING" | "APPROVED" | "REJECTED";
  admin_message: string | null;
  approved_by_staff_id: string | null;
  approved_at_ms: number | null;
  status:
    | "REQUESTED"
    | "IN_TRANSIT"
    | "RETURNED_QUARANTINE"
    | "QC_APPROVED_RESTOCKED"
    | "QC_REJECTED";
  unboxing_video_r2_key: string | null;
  inspected_gross_weight_mg: number | null;
  qc_by_staff_id: string | null;
  refund_id: string | null;
  refund_status: string | null;
  credit_note_number: string | null;
  refund_amount_paise: number | null;
  created_at_ms: number;
  updated_at_ms: number;
}
