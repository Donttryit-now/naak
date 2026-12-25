export interface CategorySubcategoryViewModel {
  id: string;
  label: string;
  href: string;
  imageSrc: string;
  imageAlt: string;
}

export interface CategoryCardViewModel {
  id: string;
  slug: string;
  label: string;
  imageSrc: string;
  imageAlt: string;
  href: string;
  subcategories: CategorySubcategoryViewModel[];
}

export interface ShopByCategoryViewModel {
  heading: string;
  categories: CategoryCardViewModel[];
}

export interface BestSellerProductViewModel {
  id: string;
  productId?: string;
  defaultVariantId?: string;
  slug: string;
  name: string;
  formattedPrice: string;
  imageSrc: string;
  imageAlt: string;
  href: string;
  availability?: string;
  categories?: string[];
  tags?: string[];
}

export interface BestSellersViewModel {
  id: string;
  heading: string;
  ctaLabel: string;
  ctaHref: string;
  products: BestSellerProductViewModel[];
}

export interface EditorialShowcaseCardViewModel {
  id: string;
  slug: string;
  label: string;
  imageSrc: string;
  imageAlt: string;
  href: string;
}

export interface ShopByGenderViewModel {
  heading: string;
  description: string;
  items: EditorialShowcaseCardViewModel[];
}

export interface ShopByOccasionViewModel {
  heading: string;
  description: string;
  items: EditorialShowcaseCardViewModel[];
}

export interface CategoryPageSiblingViewModel {
  slug: string;
  label: string;
  href: string;
}

export interface CategoryPageViewModel {
  slug: string;
  title: string;
  kind?: "category" | "collection";
  audienceLabel?: string;
  description?: string | null;
  heroImageSrc?: string | null;
  returnPolicyNote?: string | null;
  productCount: number;
  products: BestSellerProductViewModel[];
  siblingCategories: CategoryPageSiblingViewModel[];
}
