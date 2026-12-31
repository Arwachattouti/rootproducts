/**
 * C-03 (audit Phase 1) : le prix d'une ligne de panier est celui de la
 * variante choisie quand elle existe, sinon le prix du produit.
 * Le serveur (RPC create_order) recalcule avec la même règle :
 * l'affichage et la commande ne peuvent plus diverger.
 */
export interface PricedProduct {
  price?: number | null;
  variations?: Array<{ _id?: string; price?: number | null }> | null;
}

export interface PricedCartItem {
  quantity?: number | null;
  variationId?: string | null;
  product?: PricedProduct | null;
}

export const getLineUnitPrice = (item: PricedCartItem): number => {
  const product = item?.product;
  if (!product) return 0;
  if (item.variationId && product.variations?.length) {
    const variation = product.variations.find((v) => v?._id === item.variationId);
    if (variation && variation.price != null) return Number(variation.price);
  }
  return Number(product.price ?? 0);
};

/**
 * C-02 (audit Phase 1) : frais de livraison lus depuis store_settings
 * (endpoint public /api/settings/shipping), avec repli sur les valeurs
 * par défaut de la base (5 DT, gratuit dès 25 DT) dans les calculs existants.
 * Les écrans masquent ces montants tant que les réglages sont indisponibles.
 */
export const FALLBACK_STANDARD_SHIPPING_COST = 5;
export const FALLBACK_FREE_SHIPPING_THRESHOLD = 25;

/** Ne jamais afficher un montant de repli comme une donnée reçue de l’API. */
export const hasUsableShippingSettings = (
  settings: Partial<{ standardShippingCost: number; freeShippingThreshold: number }> | null | undefined,
): settings is { standardShippingCost: number; freeShippingThreshold: number } =>
  typeof settings?.standardShippingCost === 'number' && Number.isFinite(settings.standardShippingCost) && settings.standardShippingCost >= 0 &&
  typeof settings.freeShippingThreshold === 'number' && Number.isFinite(settings.freeShippingThreshold) && settings.freeShippingThreshold >= 0;

export const computeShippingCost = (
  amountAfterDiscount: number,
  standardShippingCost: number,
  freeShippingThreshold: number,
): number => {
  if (amountAfterDiscount <= 0) return 0;
  if (amountAfterDiscount >= freeShippingThreshold) return 0;
  return standardShippingCost;
};
