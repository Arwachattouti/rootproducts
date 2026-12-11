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
 * par défaut de la base (5 DT, gratuit dès 25 DT) pendant le chargement.
 */
export const FALLBACK_STANDARD_SHIPPING_COST = 5;
export const FALLBACK_FREE_SHIPPING_THRESHOLD = 25;
export const FALLBACK_EXPRESS_SHIPPING_COST = 10;

export type ShippingMethod = 'standard' | 'express';

export interface ShippingSettings {
  standardShippingCost?: number;
  freeShippingThreshold?: number;
  expressShippingCost?: number;
}

export const computeShippingCost = (
  amountAfterDiscount: number,
  standardShippingCost: number,
  freeShippingThreshold: number,
): number => {
  if (amountAfterDiscount <= 0) return 0;
  if (amountAfterDiscount >= freeShippingThreshold) return 0;
  return standardShippingCost;
};

/**
 * P0-7 (audit Phase 1) : le réglage « livraison express » de l'administrateur
 * n'avait aucun effet public. Le tunnel propose désormais les deux modes et
 * applique exactement la même règle que la RPC `create_order` :
 *  - `express` : tarif express, jamais offert (le seuil de gratuité ne
 *    s'applique qu'au mode standard) ;
 *  - `standard` : offert dès le seuil, sinon tarif standard.
 */
export const computeShippingCostForMethod = (
  amountAfterDiscount: number,
  method: ShippingMethod,
  settings: ShippingSettings = {},
): number => {
  if (method === 'express') {
    if (amountAfterDiscount <= 0) return 0;
    return Number(settings.expressShippingCost ?? FALLBACK_EXPRESS_SHIPPING_COST);
  }
  return computeShippingCost(
    amountAfterDiscount,
    Number(settings.standardShippingCost ?? FALLBACK_STANDARD_SHIPPING_COST),
    Number(settings.freeShippingThreshold ?? FALLBACK_FREE_SHIPPING_THRESHOLD),
  );
};

/**
 * P0-6 : « Plus que X DT pour la livraison gratuite ».
 * Renvoie `null` quand la livraison est déjà offerte (ou le panier vide) : le
 * message ne doit jamais afficher « plus que 0 DT ».
 */
export const remainingForFreeShipping = (
  amountAfterDiscount: number,
  freeShippingThreshold: number,
): number | null => {
  if (amountAfterDiscount <= 0) return null;
  if (!(freeShippingThreshold > 0)) return null;
  const remaining = freeShippingThreshold - amountAfterDiscount;
  if (remaining <= 0) return null;
  // Arrondi au millime supérieur : on n'annonce jamais un seuil atteint à tort.
  return Math.ceil(remaining * 1000) / 1000;
};

/** Montant en dinars, trois décimales (le millime), sans espace insécable cassée. */
export const formatDinars = (value: number): string =>
  `${Number.isFinite(value) ? value.toFixed(3) : '0.000'} DT`;
