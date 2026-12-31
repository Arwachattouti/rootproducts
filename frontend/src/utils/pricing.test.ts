import { describe, expect, it } from 'vitest';
import {
  calculateCartSubtotal, cartLinesAreDistinct, computeShippingCost, getCartProductId, getLineUnitPrice, getProductPriceRange,
  getUnavailableItemsCount, hasUsableShippingSettings, isDisplayableCartItem, isValidCartQuantity,
  type PricedCartItem,
} from './pricing';

describe('prix du panier', () => {
  it('utilise le format sélectionné ou le prix explicitement nul', () => {
    const product = { price: 5, variations: [{ _id: 'grand', price: 7 }, { _id: 'gratuit', price: 0 }, { _id: 'base', price: null }] };
    expect(getLineUnitPrice({ product, variationId: 'grand' })).toBe(7);
    expect(getLineUnitPrice({ product, variationId: 'gratuit' })).toBe(0);
    expect(getLineUnitPrice({ product, variationId: 'base' })).toBe(5); // Même règle que la RPC.
  });

  it('ne fabrique pas un prix pour un produit ou format manquant', () => {
    expect(getLineUnitPrice({ product: null })).toBeNull();
    expect(getLineUnitPrice({ product: { price: null, variations: [] } })).toBeNull();
    expect(getLineUnitPrice({ product: { price: 5 } })).toBeNull();
    expect(getLineUnitPrice({ product: { price: 5, variations: null } })).toBeNull();
    expect(getLineUnitPrice({ product: { price: 5, variations: [{ _id: 'grand', price: 7 }] }, variationId: 'absent' })).toBeNull();
    expect(getLineUnitPrice({ product: { price: 5, variations: [{ _id: 'grand', price: 7 }] } })).toBeNull();
    expect(getLineUnitPrice({ product: { price: ' ', variations: [] } })).toBeNull();
    expect(getLineUnitPrice({ product: { price: 1.2345, variations: [] } })).toBeNull();
  });

  it('refuse les structures et les nombres qui ne sont pas des montants décimaux valides', () => {
    const bad = (value: unknown) => value as PricedCartItem;
    expect(getLineUnitPrice(bad({ product: { price: 5, variations: {} } }))).toBeNull();
    expect(getLineUnitPrice(bad({ product: { price: 5, variations: [null, { _id: 'a', price: 7 }] }, variationId: 'a' }))).toBeNull();
    expect(getLineUnitPrice(bad({ product: { price: 5, variations: [{ _id: 'a', price: 7 }, { _id: 'a', price: 9 }] }, variationId: 'a' }))).toBeNull();
    expect(getLineUnitPrice(bad({ product: { price: 5, variations: [{ _id: ' a ', price: 7 }] }, variationId: ' a ' }))).toBeNull();
    expect(getLineUnitPrice(bad({ product: { price: 5, variations: [{ _id: 'a', price: 7, weight: {} }] }, variationId: 'a' }))).toBeNull();
    expect(getLineUnitPrice(bad({ product: { price: 5, variations: [] }, variationId: {} }))).toBeNull();
    for (const price of ['', ' ', '0x10', '1e2', '1.2345', -1, NaN, Infinity]) {
      expect(getLineUnitPrice(bad({ product: { price, variations: [] } }))).toBeNull();
    }
  });

  it('ne valide pas une réponse ancienne ou malformée comme un panier entièrement visible', () => {
    expect(getUnavailableItemsCount({ unavailableItemsCount: 0 })).toBe(0);
    expect(getUnavailableItemsCount({ unavailableItemsCount: 2 })).toBe(2);
    for (const cart of [undefined, null, {}, { unavailableItemsCount: -1 }, { unavailableItemsCount: '0' }, { unavailableItemsCount: 1.5 }]) {
      expect(getUnavailableItemsCount(cart)).toBeNull();
    }
    expect(getCartProductId({ _id: '', id: 'p1' })).toBe('p1');
    expect(getCartProductId({ _id: {} })).toBeNull();
    expect(isDisplayableCartItem({ product: { _id: 'p1', name: 'Test' } })).toBe(true);
    expect(isDisplayableCartItem({ product: { _id: 'p1', name: {} } })).toBe(false);
    expect(isDisplayableCartItem({ product: null })).toBe(false);
    for (const quantity of [null, '1', {}, 0, -1, 1.5, 1001]) expect(isValidCartQuantity(quantity)).toBe(false);
    expect(isValidCartQuantity(1)).toBe(true);
    const line = { product: { _id: 'p1', name: 'Test' }, variationId: 'a', quantity: 1 };
    expect(cartLinesAreDistinct([line, { ...line, variationId: 'b' }])).toBe(true);
    expect(cartLinesAreDistinct([line, line])).toBe(false);
  });

  it('calcule une fourchette seulement lorsque tous les formats sont connus', () => {
    expect(getProductPriceRange({ price: 0, variations: [] })).toEqual({ min: 0, max: 0 });
    expect(getProductPriceRange({ price: 5, variations: [{ _id: 'a', price: null }, { _id: 'b', price: 7 }] })).toEqual({ min: 5, max: 7 });
    expect(getProductPriceRange({ price: 5, variations: [{ _id: 'a', price: -1 }] })).toBeNull();
    expect(getProductPriceRange({ price: 5, variations: [null] })).toBeNull();
    expect(getProductPriceRange({ price: 5 })).toBeNull();
  });

  it('additionne en millièmes et refuse une quantité ou un prix inconnu', () => {
    expect(calculateCartSubtotal([{ product: { price: 0.1, variations: [] }, quantity: 1 }, { product: { price: 0.2, variations: [] }, quantity: 1 }])).toBe(0.3);
    expect(calculateCartSubtotal([{ product: { price: 67834080.077, variations: [] }, quantity: 1 }])).toBe(67834080.077);
    expect(calculateCartSubtotal([{ product: { price: 0, variations: [] }, quantity: 1 }])).toBe(0);
    expect(calculateCartSubtotal([{ product: { price: 2, variations: [] }, quantity: 0 }])).toBeNull();
    expect(calculateCartSubtotal([{ product: { price: null, variations: [] }, quantity: 1 }])).toBeNull();
    expect(calculateCartSubtotal([{ product: { price: 999_999_999.999, variations: [] }, quantity: 2 }])).toBeNull();
    expect(calculateCartSubtotal(undefined)).toBeNull();
  });
});

describe('réglages de livraison affichables', () => {
  it('accepte les montants nuls et préserve les règles de calcul existantes', () => {
    expect(hasUsableShippingSettings({ standardShippingCost: 0, freeShippingThreshold: 0 })).toBe(true);
    expect(computeShippingCost(14, 5, 25)).toBe(5);
    expect(computeShippingCost(25, 5, 25)).toBe(0);
  });

  it('applique les 5 DT au-dessous de 25 DT après réduction, puis la gratuité au seuil', () => {
    expect(computeShippingCost(0, 5, 25)).toBe(0);
    expect(computeShippingCost(0.001, 5, 25)).toBe(5);
    expect(computeShippingCost(24.999, 5, 25)).toBe(5);
    expect(computeShippingCost(25, 5, 25)).toBe(0);
    expect(computeShippingCost(25.001, 5, 25)).toBe(0);
    expect(computeShippingCost(25 - 2.5, 5, 25)).toBe(5);
  });

  it('refuse les réglages absents, incomplets, négatifs ou non finis', () => {
    expect(hasUsableShippingSettings(undefined)).toBe(false);
    expect(hasUsableShippingSettings({ standardShippingCost: 5 })).toBe(false);
    expect(hasUsableShippingSettings({ standardShippingCost: -1, freeShippingThreshold: 25 })).toBe(false);
    expect(hasUsableShippingSettings({ standardShippingCost: NaN, freeShippingThreshold: 25 })).toBe(false);
    expect(hasUsableShippingSettings({ standardShippingCost: 5, freeShippingThreshold: Infinity })).toBe(false);
    expect(hasUsableShippingSettings({ standardShippingCost: 5.0001, freeShippingThreshold: 25 })).toBe(false);
    expect(hasUsableShippingSettings({ standardShippingCost: 1_000_000_000, freeShippingThreshold: 25 })).toBe(false);
  });
});
