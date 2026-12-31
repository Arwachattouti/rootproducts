import type { CartItem } from '../types';

/** Prix affichés à titre de devis : le serveur recalcule toujours la commande. */
export interface PricedProduct {
  price?: number | string | null;
  variations?: Array<{ _id?: string; price?: number | string | null }> | null;
}

export interface PricedCartItem {
  quantity?: number | null;
  variationId?: string | null;
  product?: PricedProduct | null;
}

export const readMoneyAmount = (value: unknown): number | null => {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const text = typeof value === 'string' ? value.trim() : String(value);
  // La représentation décimale évite de rejeter un millième valide à cause
  // de l'erreur binaire de multiplication des grands montants.
  if (!/^\d{1,9}(?:\.\d{1,3})?$/.test(text)) return null;
  const amount = Number(text);
  return Number.isFinite(amount) && amount <= 999_999_999.999 ? amount : null;
};

/** Un prix de format absent ou NULL reprend le prix produit, comme la RPC. */
export const getVariationPrice = (productPrice: unknown, variationPrice: unknown): number | null =>
  readMoneyAmount(variationPrice ?? productPrice);

/** Contrat des produits hydratés : [] sans format, identifiants uniques sinon. */
export const hasValidProductVariations = (value: unknown): boolean => {
  if (!Array.isArray(value)) return false;
  const seen = new Set<string>();
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
    const { _id, weight } = entry as { _id?: unknown; weight?: unknown };
    if (typeof _id !== 'string' || !_id || _id !== _id.trim() || _id.length > 255 || seen.has(_id) ||
        (weight != null && typeof weight !== 'string')) return false;
    seen.add(_id);
  }
  return true;
};

/** Fourchette complète du produit, ou null si un prix ou format est inconnu. */
export const getProductPriceRange = (product: { price?: unknown; variations?: unknown }): { min: number; max: number } | null => {
  if (!hasValidProductVariations(product.variations) || !Array.isArray(product.variations)) return null;
  const prices = product.variations.length
    ? product.variations.map((variation) => getVariationPrice(product.price, variation.price))
    : [readMoneyAmount(product.price)];
  if (prices.some((price) => price === null)) return null;
  const knownPrices = prices as number[];
  return {
    min: knownPrices.reduce((min, price) => Math.min(min, price)),
    max: knownPrices.reduce((max, price) => Math.max(max, price)),
  };
};

/** Un prix ou un format introuvable n'est jamais assimilé à zéro. */
export const getLineUnitPrice = (item: PricedCartItem | null | undefined): number | null => {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
  const product = item.product;
  if (!product || typeof product !== 'object' || Array.isArray(product) ||
      !Array.isArray(product.variations) || !hasValidProductVariations(product.variations) ||
      (item.variationId != null && typeof item.variationId !== 'string')) return null;
  // La réponse hydratée doit indiquer explicitement [] pour un produit sans format.
  const variations = product.variations;
  if (item.variationId) {
    const variation = variations.find((v) => v._id === item.variationId);
    if (!variation) return null;
    return getVariationPrice(product.price, variation.price);
  }
  if (variations.length) return null; // Un format doit être choisi.
  return readMoneyAmount(product.price);
};

/** Une ancienne API sans ce compteur ne garantit pas que toutes les lignes sont visibles. */
export const getUnavailableItemsCount = (cart: unknown): number | null => {
  if (!cart || typeof cart !== 'object' || Array.isArray(cart)) return null;
  const count = (cart as { unavailableItemsCount?: unknown }).unavailableItemsCount;
  return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : null;
};

export const getCartProductId = (product: unknown): string | null => {
  if (!product || typeof product !== 'object' || Array.isArray(product)) return null;
  const { _id, id } = product as { _id?: unknown; id?: unknown };
  for (const candidate of [_id, id]) {
    if (typeof candidate === 'string' && candidate.trim() && candidate.length <= 255) return candidate;
  }
  return null;
};

/** Ne rendre que des lignes dont les informations minimales sont sûres pour React. */
export const isDisplayableCartItem = (item: unknown): item is CartItem => {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const product = (item as { product?: unknown }).product;
  return getCartProductId(product) !== null && typeof (product as { name?: unknown }).name === 'string';
};

export const isValidCartQuantity = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 1000;

/** Un panier ordinaire ne contient qu'une ligne par produit et format. */
export const cartLinesAreDistinct = (items: unknown): boolean => {
  if (!Array.isArray(items)) return false;
  const seen = new Set<string>();
  for (const item of items) {
    if (!isDisplayableCartItem(item) || (item.variationId != null && typeof item.variationId !== 'string')) return false;
    const key = JSON.stringify([getCartProductId(item.product), item.variationId || '']);
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
};

/** Addition en millièmes ; null signifie que le devis ne peut être confirmé. */
export const calculateCartSubtotal = (items: PricedCartItem[] | null | undefined): number | null => {
  if (!Array.isArray(items)) return null;
  let millimes = 0;
  for (const item of items) {
    const price = getLineUnitPrice(item);
    const quantity = item?.quantity;
    if (price === null || !isValidCartQuantity(quantity)) return null;
    millimes += Math.round(price * 1000) * quantity;
    // La RPC et la colonne SQL utilisent numeric(12,3).
    if (!Number.isSafeInteger(millimes) || millimes > 999_999_999_999) return null;
  }
  return millimes / 1000;
};

/** Les frais proviennent uniquement des réglages explicitement enregistrés. */
export const hasUsableShippingSettings = (
  settings: Partial<{ standardShippingCost: number; freeShippingThreshold: number }> | null | undefined,
): settings is { standardShippingCost: number; freeShippingThreshold: number } =>
  typeof settings?.standardShippingCost === 'number' && readMoneyAmount(settings.standardShippingCost) !== null &&
  typeof settings.freeShippingThreshold === 'number' && readMoneyAmount(settings.freeShippingThreshold) !== null;

export const computeShippingCost = (
  amountAfterDiscount: number,
  standardShippingCost: number,
  freeShippingThreshold: number,
): number => {
  if (amountAfterDiscount <= 0) return 0;
  if (amountAfterDiscount >= freeShippingThreshold) return 0;
  return standardShippingCost;
};
