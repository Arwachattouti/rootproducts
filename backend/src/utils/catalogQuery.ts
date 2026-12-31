import { errors } from '../middleware/AsyncHandler';
import { readMoneyAmount } from './money';

export type CatalogSort = 'default' | 'name' | 'price-asc' | 'price-desc';
export interface CatalogQuery {
  search: string | null;
  categories: string[] | null;
  inStock: boolean;
  discounted: boolean;
  maxPrice: number | null;
  sortBy: CatalogSort;
  page: number;
  limit: number;
}

const invalid = () => errors.badRequest('Filtres du catalogue invalides.', 'CATALOG_FILTER_INVALID');
const single = (value: unknown): string | undefined => {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') throw invalid();
  return value;
};
const positiveInteger = (value: unknown, fallback: number, max: number): number => {
  const text = single(value);
  if (text === undefined) return fallback;
  if (!/^[1-9]\d*$/.test(text)) throw invalid();
  const number = Number(text);
  if (!Number.isSafeInteger(number) || number > max) throw invalid();
  return number;
};
const flag = (value: unknown): boolean => {
  const text = single(value);
  if (text === undefined || text === 'false') return false;
  if (text === 'true') return true;
  throw invalid();
};

/** Validation stricte avant de transmettre les critères à la fonction SQL. */
export const readCatalogQuery = (query: Record<string, unknown>): CatalogQuery => {
  const searchValue = single(query.search)?.trim() || null;
  if (searchValue && searchValue.length > 200) throw invalid();

  const categoriesValue = single(query.category);
  const categories = categoriesValue ? categoriesValue.split(',').map((value) => value.trim()) : null;
  if (categories && (categories.length > 10 || categories.some((value) => !value || value.length > 100))) throw invalid();

  const priceValue = single(query.maxPrice);
  const maxPrice = priceValue === undefined ? null : readMoneyAmount(priceValue);
  if (priceValue !== undefined && maxPrice === null) throw invalid();

  const sortBy = single(query.sortBy) || 'default';
  if (!['default', 'name', 'price-asc', 'price-desc'].includes(sortBy)) throw invalid();

  return {
    search: searchValue,
    categories: categories ? [...new Set(categories)] : null,
    inStock: flag(query.inStock),
    discounted: flag(query.discounted),
    maxPrice,
    sortBy: sortBy as CatalogSort,
    page: positiveInteger(query.page, 1, 1_000_000),
    limit: positiveInteger(query.limit, 20, 100),
  };
};
