import { hasValidProductVariations } from './pricing';

/** Un stock de produit est un entier PostgreSQL non négatif, pas une estimation. */
export const readStockCount = (value: unknown): number | null => {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+$/.test(value.trim())) return null;
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0 && count <= 2_147_483_647 ? count : null;
};

/** Une variante en stock suffit, sauf si la liste des formats est malformée. */
export const getProductStockStatus = (product: { variations?: unknown; countInStock?: unknown }): 'available' | 'out_of_stock' | 'unknown' => {
  if (!hasValidProductVariations(product.variations) || !Array.isArray(product.variations)) return 'unknown';
  const stocks = product.variations.length
    ? product.variations.map((variation) => readStockCount(variation.countInStock))
    : [readStockCount(product.countInStock)];
  if (stocks.some((stock) => stock !== null && stock > 0)) return 'available';
  return stocks.every((stock) => stock !== null && stock === 0) ? 'out_of_stock' : 'unknown';
};
