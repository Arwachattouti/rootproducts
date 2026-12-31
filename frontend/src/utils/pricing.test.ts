import { describe, expect, it } from 'vitest';
import { computeShippingCost, hasUsableShippingSettings } from './pricing';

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
  });
});
