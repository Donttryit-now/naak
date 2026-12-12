export type CategoryAudience = "women" | "men";

export interface CategoryCardViewModel {
  id: string;
  slug: string;
  label: string;
  audience: CategoryAudience;
  imageSrc: string;
  imageAlt: string;
  href: string;
}

export interface ShopByCategoryViewModel {
  heading: string;
  defaultAudience: CategoryAudience;
  categoriesByAudience: Record<CategoryAudience, CategoryCardViewModel[]>;
}

export interface BestSellerProductViewModel {
  id: string;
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

export interface GiftRelationCardViewModel {
  id: string;
  slug: string;
  roleLabel: string;
  tagline: string;
  imageSrc: string;
  imageAlt: string;
  href: string;
}

export interface GiftByRelationViewModel {
  heading: string;
  subheading?: string;
  relations: GiftRelationCardViewModel[];
}
