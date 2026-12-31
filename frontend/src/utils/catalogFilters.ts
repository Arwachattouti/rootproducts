import type { CatalogFilters, CatalogSort } from '../types';
import { readMoneyAmount } from './pricing';

/** L'URL est la source de vérité : retour navigateur et rechargement conservent les filtres. */
export const readCatalogFilters = (params: URLSearchParams): CatalogFilters => {
  const rawCategories = params.get('category') || '';
  const categories = rawCategories.split(',').map((value) => value.trim());
  const category = rawCategories && categories.length <= 10 &&
    categories.every((value) => value && value.length <= 100) ? [...new Set(categories)].join(',') : undefined;
  const rawSearch = params.get('search') || '';
  const search = rawSearch.trim().slice(0, 200) || undefined;
  const rawSort = params.get('sortBy') || 'default';
  const sortBy = (['default', 'name', 'price-asc', 'price-desc'] as string[]).includes(rawSort)
    ? rawSort as CatalogSort : 'default';
  const rawPrice = params.get('maxPrice');
  const maxPrice = rawPrice === null ? null : readMoneyAmount(rawPrice);
  const rawPage = params.get('page') || '1';
  const parsedPage = /^[1-9]\d*$/.test(rawPage) ? Number(rawPage) : 1;
  const page = Number.isSafeInteger(parsedPage) && parsedPage <= 1_000_000 ? parsedPage : 1;
  return {
    category,
    search,
    sortBy,
    inStock: params.get('inStock') === 'true' || undefined,
    discounted: params.get('discounted') === 'true' || undefined,
    maxPrice: maxPrice ?? undefined,
    page,
    limit: 20,
  };
};

/** Changer un filtre conserve les autres critères et revient à la première page. */
export const updateCatalogParam = (params: URLSearchParams, key: string, value: string | null): URLSearchParams => {
  const next = new URLSearchParams(params);
  if (value === null || value === '') next.delete(key); else next.set(key, value);
  if (key !== 'page') next.delete('page');
  return next;
};
