export interface CartLineItemViewModel {
  id: string;
  productId?: string;
  variantId?: string;
  slug: string;
  sku: string;
  name: string;
  variantLabel: string;
  purityLabel: string;
  netWeightLabel: string;
  quantity: number;
  formattedUnitPrice: string;
  imageSrc: string;
  imageAlt: string;
  href: string;
}

export interface CartSummaryLineViewModel {
  label: string;
  formattedAmount: string;
  isTotal?: boolean;
}

export interface CartPageViewModel {
  cartId?: string | null;
  rateSnapshotExpired?: boolean;
  couponCode?: string | null;
  pincode?: string | null;
  items: CartLineItemViewModel[];
  summaryLines: CartSummaryLineViewModel[];
}
