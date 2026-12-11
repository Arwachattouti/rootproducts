import { beforeEach, describe, expect, it } from 'vitest';
import {
  addGuestCartLine,
  clearGuestCart,
  guestCartCount,
  hasGuestCart,
  mergeGuestCartIntoAccount,
  readGuestCart,
  removeGuestCartLine,
} from './guestCart';

/**
 * P0-3 : panier d'un visiteur non connecté. Aucun montant n'est stocké ici,
 * seulement des identifiants et des quantités ; le serveur revérifie tout.
 */

describe('panier de visiteur', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('est vide au départ', () => {
    expect(readGuestCart()).toEqual([]);
    expect(hasGuestCart()).toBe(false);
    expect(guestCartCount()).toBe(0);
  });

  it('additionne la même ligne plutôt que de la dupliquer', () => {
    addGuestCartLine({ productId: 'p1', quantity: 1 });
    addGuestCartLine({ productId: 'p1', quantity: 2 });
    expect(readGuestCart()).toEqual([{ productId: 'p1', variationId: undefined, quantity: 3 }]);
    expect(guestCartCount()).toBe(3);
  });

  it('distingue deux variantes du même produit', () => {
    addGuestCartLine({ productId: 'p1', variationId: 'v1', quantity: 1 });
    addGuestCartLine({ productId: 'p1', variationId: 'v2', quantity: 1 });
    expect(readGuestCart()).toHaveLength(2);
  });

  it('borne la quantité pour éviter une valeur aberrante', () => {
    addGuestCartLine({ productId: 'p1', quantity: 500 });
    expect(readGuestCart()[0].quantity).toBe(99);
    addGuestCartLine({ productId: 'p2', quantity: -3 });
    expect(readGuestCart().find((line) => line.productId === 'p2')?.quantity).toBe(1);
  });

  it('supprime une ligne précise', () => {
    addGuestCartLine({ productId: 'p1', variationId: 'v1', quantity: 1 });
    addGuestCartLine({ productId: 'p1', variationId: 'v2', quantity: 1 });
    removeGuestCartLine('p1', 'v1');
    expect(readGuestCart()).toEqual([{ productId: 'p1', variationId: 'v2', quantity: 1 }]);
  });

  it('ignore un contenu illisible plutôt que de casser la page', () => {
    window.localStorage.setItem('roothistory.guestCart.v1', '{pas du json');
    expect(readGuestCart()).toEqual([]);
  });

  it('se vide après fusion dans le compte', async () => {
    addGuestCartLine({ productId: 'p1', quantity: 2 });
    const sent: unknown[] = [];
    const result = await mergeGuestCartIntoAccount(async (args) => {
      sent.push(args);
      return { unwrap: async () => ({}) };
    });
    expect(sent).toEqual([{ productId: 'p1', variationId: undefined, quantity: 2 }]);
    expect(result.merged).toBe(1);
    expect(readGuestCart()).toEqual([]);
  });

  it('conserve les lignes refusées par le serveur (stock épuisé)', async () => {
    addGuestCartLine({ productId: 'p1', quantity: 1 });
    addGuestCartLine({ productId: 'p2', quantity: 1 });
    const result = await mergeGuestCartIntoAccount(async (args) => ({
      unwrap: async () => {
        if (args.productId === 'p2') throw new Error('INSUFFICIENT_STOCK');
        return {};
      },
    }));
    expect(result.merged).toBe(1);
    expect(result.failed.map((line) => line.productId)).toEqual(['p2']);
    expect(readGuestCart().map((line) => line.productId)).toEqual(['p2']);
  });

  it('ne fait rien quand le panier local est vide', async () => {
    const result = await mergeGuestCartIntoAccount(async () => ({ unwrap: async () => ({}) }));
    expect(result).toEqual({ merged: 0, failed: [], cart: null });
    clearGuestCart();
    expect(hasGuestCart()).toBe(false);
  });
});
