export interface ProductGalleryImageViewModel {
  id: string;
  src: string;
  alt: string;
}

export interface ProductWeightViewModel {
  grossGrams: string;
  lessGrams: string;
  netGrams: string;
}

export interface ProductVariantOptionViewModel {
  id: string;
  skuCode: string;
  label: string;
}

export interface ProductContentViewModel {
  id: string;
  slug: string;
  sku: string;
  name: string;
  description: string;
  purityLabel: string;
  hallmarkRef: string;
  weights: ProductWeightViewModel;
  sizeOptions: string[];
  variants: ProductVariantOptionViewModel[];
  categories: string[];
  tags: string[];
  images: ProductGalleryImageViewModel[];
}

export interface PriceBreakdownLineViewModel {
  label: string;
  formattedAmount: string;
}

export interface ProductPriceAndAvailabilityViewModel {
  formattedPrice: string;
  availabilityLabel: string;
  inStock: boolean;
  rateSnapshotLabel: string;
  breakdown: PriceBreakdownLineViewModel[];
}
