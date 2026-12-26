export interface AdminCancellationRequestRow {
  id: string;
  order_id: string;
  customer_id: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  admin_message: string | null;
  reviewed_by_staff_id: string | null;
  reviewed_at_ms: number | null;
  created_at_ms: number;
  updated_at_ms: number;
  order_number?: string;
  gst_invoice_number?: string;
  grand_total_paise?: number;
  payment_status?: string;
  fulfillment_status?: string;
  channel?: string;
}

export interface AdminOrderDetailPayload {
  order: {
    id: string;
    orderNumber: string;
    channel: string;
    gstInvoiceNumber: string;
    sellerGstin: string;
    buyerGstin: string | null;
    maskedKycPan: string | null;
    placeOfSupplyStateCode: string;
    isInterState: boolean;
    subtotal: { amountMinor: number };
    discountTotal: { amountMinor: number };
    shippingFee: { amountMinor: number };
    cgstTotal: { amountMinor: number };
    sgstTotal: { amountMinor: number };
    igstTotal: { amountMinor: number };
    grandTotal: { amountMinor: number };
    paymentStatus: string;
    fulfillmentStatus: string;
    archiveSha256: string;
    shippingAddress: {
      recipientName: string;
      recipientPhone: string;
      line1: string;
      pincode: string;
    } | null;
    lines: Array<{
      id: string;
      titleSnapshot: string;
      purity: string;
      hsnCode: string;
      quantity: number;
      unitWeight: { grossMg: number; lessMg: number; netMg: number };
      appliedRatePerGram: { amountMinor: number };
      metalBase: { amountMinor: number };
      makingCharge: { amountMinor: number };
      stoneCharge: { amountMinor: number };
      tax: { amountMinor: number };
      lineTotal: { amountMinor: number };
    }>;
    payments: Array<{
      id: string;
      method: string;
      amount: { amountMinor: number };
      status: string;
      gatewayOrderId: string | null;
    }>;
    createdAt: string;
  };
  shipment: {
    id: string;
    carrier_code: string;
    awb_number: string | null;
    status: string;
    dispatch_proof_r2_key: string | null;
    tamper_seal_serial?: string | null;
    weighed_package_grams?: number | null;
  } | null;
  returns: Array<{
    id: string;
    order_line_id: string;
    quantity: number;
    return_channel: string;
    reason_code: string;
    customer_note: string | null;
    approval_status: string;
    admin_message: string | null;
    status: string;
    created_at_ms: number;
  }>;
  cancellationRequests: AdminCancellationRequestRow[];
  refunds: Array<{
    id: string;
    return_id: string | null;
    credit_note_number: string;
    amount_paise: number;
    status: string;
    created_at_ms: number;
  }>;
}
