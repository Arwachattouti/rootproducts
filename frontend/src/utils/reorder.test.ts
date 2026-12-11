import { describe, expect, it } from 'vitest';
import { lineProductId, linesToRestore, totalItemCount } from './reorder';

/**
 * P1-11 : « Commander à nouveau » doit reconstituer le panier à partir des
 * lignes réellement enregistrées, en conservant les quantités, et sans
 * inventer de produit quand la ligne ne porte plus d'identifiant.
 */

describe('ligne de commande : identification du produit', () => {
  it('accepte un identifiant brut', () => {
    expect(lineProductId({ product: 'prod-1' })).toBe('prod-1');
  });

  it('accepte un produit imbriqué (`_id` ou `id`)', () => {
    expect(lineProductId({ product: { _id: 'prod-1' } })).toBe('prod-1');
    expect(lineProductId({ product: { id: 'prod-2' } })).toBe('prod-2');
  });

  it('refuse une ligne sans produit identifiable', () => {
    expect(lineProductId({})).toBeNull();
    expect(lineProductId({ product: '' })).toBeNull();
    expect(lineProductId({ product: { name: 'Harissa' } })).toBeNull();
    expect(lineProductId({ product: null })).toBeNull();
  });
});

describe('préparation du panier', () => {
  it('conserve les quantités commandées', () => {
    const lines = linesToRestore([
      { product: 'prod-1', quantity: 2 },
      { product: { _id: 'prod-2' }, quantity: 3 },
    ]);
    expect(lines).toEqual([
      { productId: 'prod-1', quantity: 2 },
      { productId: 'prod-2', quantity: 3 },
    ]);
  });

  it('transmet la variation quand elle existe', () => {
    const lines = linesToRestore([{ product: 'prod-1', quantity: 1, variationId: 'var-2' }]);
    expect(lines[0]).toEqual({ productId: 'prod-1', variationId: 'var-2', quantity: 1 });
  });

  it('retombe à 1 si la quantité est absente ou incohérente', () => {
    const lines = linesToRestore([
      { product: 'prod-1' },
      { product: 'prod-2', quantity: 0 },
      { product: 'prod-3', quantity: -2 },
      { product: 'prod-4', quantity: Number.NaN },
    ]);
    expect(lines.map((line) => line.quantity)).toEqual([1, 1, 1, 1]);
  });

  it('ignore les lignes non rachetables sans planter', () => {
    const lines = linesToRestore([
      { product: 'prod-1', quantity: 1 },
      { name: 'Produit supprimé du catalogue', quantity: 4 },
    ]);
    expect(lines).toHaveLength(1);
    expect(lines[0].productId).toBe('prod-1');
  });

  it('accepte une commande sans ligne', () => {
    expect(linesToRestore(undefined)).toEqual([]);
    expect(linesToRestore(null)).toEqual([]);
    expect(linesToRestore([])).toEqual([]);
  });
});

describe('comptage des articles', () => {
  it('additionne les quantités, pas les lignes', () => {
    expect(totalItemCount([{ quantity: 2 }, { quantity: 3 }])).toBe(5);
  });

  it('ignore les quantités illisibles', () => {
    expect(totalItemCount([{ quantity: 2 }, {}, { quantity: Number.NaN }])).toBe(2);
  });
});
