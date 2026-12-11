import { describe, expect, it } from 'vitest';
import {
  computeShippingCostForMethod,
  formatDinars,
  getLineUnitPrice,
  remainingForFreeShipping,
} from './pricing';
import { GOVERNORATES, isGovernorate } from './governorates';
import { formatTunisianPhone, normalizeTunisianPhone } from './phone';

/**
 * Règles de frais de livraison (P0-6 / P0-7) et de normalisation du
 * téléphone/gouvernorat (P0-1 / P0-2). Ces fonctions décident de montants
 * affichés au client : elles doivent suivre exactement la RPC `create_order`.
 */

const SETTINGS = {
  standardShippingCost: 5,
  freeShippingThreshold: 25,
  expressShippingCost: 10,
};

describe('frais de livraison — mode standard', () => {
  it('applique le tarif standard sous le seuil', () => {
    expect(computeShippingCostForMethod(12, 'standard', SETTINGS)).toBe(5);
  });

  it('offre la livraison au seuil exact', () => {
    expect(computeShippingCostForMethod(25, 'standard', SETTINGS)).toBe(0);
  });

  it('offre la livraison au-dessus du seuil', () => {
    expect(computeShippingCostForMethod(80, 'standard', SETTINGS)).toBe(0);
  });

  it('ne facture rien pour un panier vide', () => {
    expect(computeShippingCostForMethod(0, 'standard', SETTINGS)).toBe(0);
  });

  it('utilise les valeurs par défaut quand les réglages ne sont pas chargés', () => {
    expect(computeShippingCostForMethod(10, 'standard', {})).toBe(5);
    expect(computeShippingCostForMethod(30, 'standard', {})).toBe(0);
  });
});

describe('frais de livraison — mode express (P0-7)', () => {
  it('applique le tarif express réglé en admin', () => {
    expect(computeShippingCostForMethod(12, 'express', SETTINGS)).toBe(10);
  });

  it('ne rend pas l’express gratuit au seuil (sinon le réglage ne sert à rien)', () => {
    expect(computeShippingCostForMethod(200, 'express', SETTINGS)).toBe(10);
  });

  it('reste nul pour un panier vide', () => {
    expect(computeShippingCostForMethod(0, 'express', SETTINGS)).toBe(0);
  });

  it('suit le réglage admin quand il change', () => {
    expect(
      computeShippingCostForMethod(12, 'express', {
        ...SETTINGS,
        expressShippingCost: 18.5,
      }),
    ).toBe(18.5);
  });
});

describe('« Plus que X DT pour la livraison gratuite »', () => {
  it('annonce le reste à atteindre', () => {
    expect(remainingForFreeShipping(12, 25)).toBe(13);
  });

  it('arrondit au millime supérieur', () => {
    expect(remainingForFreeShipping(12.0005, 25)).toBe(13);
    expect(remainingForFreeShipping(24.9994, 25)).toBe(0.001);
  });

  it('ne s’affiche pas quand le seuil est atteint ou le panier vide', () => {
    expect(remainingForFreeShipping(25, 25)).toBeNull();
    expect(remainingForFreeShipping(40, 25)).toBeNull();
    expect(remainingForFreeShipping(0, 25)).toBeNull();
  });

  it('ne s’affiche pas si aucun seuil n’est réglé', () => {
    expect(remainingForFreeShipping(10, 0)).toBeNull();
  });
});

describe('prix d’une ligne de panier', () => {
  it('prend le prix de la variante choisie', () => {
    expect(
      getLineUnitPrice({
        quantity: 1,
        variationId: 'v2',
        product: { price: 10, variations: [{ _id: 'v1', price: 8 }, { _id: 'v2', price: 12 }] },
      }),
    ).toBe(12);
  });

  it('retombe sur le prix produit sans variante', () => {
    expect(getLineUnitPrice({ quantity: 1, product: { price: 9.5 } })).toBe(9.5);
  });

  it('vaut zéro pour une ligne sans produit', () => {
    expect(getLineUnitPrice({ quantity: 1, product: null })).toBe(0);
  });
});

describe('affichage des montants', () => {
  it('affiche trois décimales', () => {
    expect(formatDinars(5)).toBe('5.000 DT');
    expect(formatDinars(12.3456)).toBe('12.346 DT');
  });
});

describe('gouvernorats (P0-2)', () => {
  it('contient les 24 gouvernorats', () => {
    expect(GOVERNORATES).toHaveLength(24);
    expect(new Set(GOVERNORATES).size).toBe(24);
  });

  it('reconnaît un gouvernorat officiel et refuse une saisie libre', () => {
    expect(isGovernorate('Tunis')).toBe(true);
    expect(isGovernorate('Kébili')).toBe(true);
    expect(isGovernorate('Tunis Centre')).toBe(false);
  });
});

describe('téléphone tunisien (P0-1)', () => {
  it('normalise les formes réellement saisies', () => {
    expect(normalizeTunisianPhone('98 123 456')).toBe('21698123456');
    expect(normalizeTunisianPhone('+216 98 123 456')).toBe('21698123456');
    expect(normalizeTunisianPhone('098123456')).toBe('21698123456');
    expect(normalizeTunisianPhone('21698123456')).toBe('21698123456');
  });

  it('refuse un numéro invalide', () => {
    expect(normalizeTunisianPhone('12345')).toBeNull();
    expect(normalizeTunisianPhone('01 23 45 67')).toBeNull();
    expect(normalizeTunisianPhone('98 12 34')).toBeNull();
    expect(normalizeTunisianPhone('')).toBeNull();
  });

  it('affiche une forme lisible', () => {
    expect(formatTunisianPhone('21698123456')).toBe('+216 98 123 456');
  });
});
