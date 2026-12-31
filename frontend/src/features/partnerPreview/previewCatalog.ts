import type { CatalogFilters, CatalogPage, Product } from '../../types';
import { getProductPriceRange, getVariationPrice, readMoneyAmount } from '../../utils/pricing';
import { getProductStockStatus, readStockCount } from '../../utils/stock';
import type { ProductDraft } from './PartnerDemoContext';

export type PreviewProduct = Product & { previewSource: 'public' | 'example'; previewPhoto?: File; previewPhotoAlt?: string };

/** Les brouillons n'entrent jamais dans le catalogue avant validation simulée. */
export const previewProducts = (publicProducts: Product[], drafts: ProductDraft[]): PreviewProduct[] => {
  const examples: PreviewProduct[] = drafts.filter((item) => item.status === 'approved').map((item) => {
    const price = readMoneyAmount(item.price);
    const count = item.stockOwner === 'producer' ? readStockCount(item.stock) : null;
    return {
      _id: `apercu-exemple-${item.id}`,
      name: item.name,
      description: item.description,
      category: item.category,
      origin: item.origin,
      // La photo fictive reste uniquement en mémoire : aucune URL externe ni
      // téléversement n'est créé pour cet exemple.
      images: [],
      ...(item.imageFile ? { previewPhoto: item.imageFile, previewPhotoAlt: item.imageAlt } : {}),
      ingredients: [],
      benefits: [],
      variations: [],
      rating: 0,
      reviewCount: 0,
      ...(price !== null ? { price } : {}),
      ...(count !== null ? { countInStock: count } : {}),
      isDemo: true,
      previewSource: 'example',
    };
  });
  return [...examples, ...publicProducts.map((item): PreviewProduct => ({ ...item, previewSource: 'public' }))];
};

const fold = (value: string): string => value.trim().toLocaleLowerCase('fr');

const hasDiscount = (product: Product): boolean => {
  const range = getProductPriceRange(product);
  if (!range || !Array.isArray(product.variations)) return false;
  if (product.variations.length) return product.variations.some((variation) => {
    const previous = readMoneyAmount(variation.originalPrice);
    const current = getVariationPrice(product.price, variation.price);
    return previous !== null && current !== null && previous > current;
  });
  const previous = readMoneyAmount(product.originalPrice);
  return previous !== null && previous > range.min;
};

/** Même ordre des opérations que le catalogue : filtrer puis paginer. */
export const previewCatalogPage = (all: PreviewProduct[], filters: CatalogFilters): CatalogPage & { data: PreviewProduct[] } => {
  const categories = (filters.category || '').split(',').map(fold).filter(Boolean);
  const search = fold(filters.search || '');
  const beforePrice = all.filter((product) =>
    (!categories.length || categories.includes(fold(product.category || ''))) &&
    (!search || [product.name, product.description, product.category, product.brand]
      .some((part) => typeof part === 'string' && fold(part).includes(search))) &&
    (!filters.inStock || getProductStockStatus(product) === 'available') &&
    (!filters.discounted || hasDiscount(product)),
  );
  const maxPrice = beforePrice.reduce<number | null>((max, product) => {
    const range = getProductPriceRange(product);
    return range ? Math.max(max ?? 0, range.max) : max;
  }, null);
  const matched = beforePrice.filter((product) => {
    if (filters.maxPrice === undefined) return true;
    const range = getProductPriceRange(product);
    return range !== null && range.min <= filters.maxPrice;
  });
  const sorted = [...matched].sort((a, b) => {
    if (filters.sortBy === 'name') return a.name.localeCompare(b.name, 'fr');
    if (filters.sortBy === 'price-asc' || filters.sortBy === 'price-desc') {
      const aPrice = getProductPriceRange(a)?.min;
      const bPrice = getProductPriceRange(b)?.min;
      if (aPrice === undefined && bPrice === undefined) return a.name.localeCompare(b.name, 'fr');
      if (aPrice === undefined) return 1;
      if (bPrice === undefined) return -1;
      const difference = filters.sortBy === 'price-asc' ? aPrice - bPrice : bPrice - aPrice;
      return difference || a.name.localeCompare(b.name, 'fr');
    }
    // L'ordre par défaut est stable : exemples approuvés puis catalogue public.
    return 0;
  });
  const page = filters.page || 1;
  const limit = filters.limit || 20;
  const total = sorted.length;
  const pages = Math.ceil(total / limit);
  return {
    data: sorted.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, pages, hasNextPage: page < pages, hasPreviousPage: page > 1 },
    maxPrice,
  };
};
