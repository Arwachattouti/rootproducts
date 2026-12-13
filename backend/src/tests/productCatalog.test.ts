/**
 * Catalogue produits : ce que l'admin saisit est réellement enregistré,
 * et le produit créé apparaît dans la boutique publique.
 *
 * Deux pertes silencieuses étaient possibles avant ces tests :
 *  - `sku` n'était pas déclaré dans le schéma de validation : zod le
 *    supprimait, la référence saisie dans le back-office n'arrivait jamais
 *    en base ;
 *  - le formulaire d'édition renvoie la fiche entière, donc un produit
 *    existant est réenregistré à travers `validateProduct` : tout champ
 *    absent du schéma est perdu à chaque enregistrement.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

type Row = Record<string, any>;
const db: Record<string, Row[]> = {};
let counter = 0;

const matches = (row: Row, filters: Record<string, any> = {}) =>
  Object.entries(filters).every(([key, condition]) => {
    if (condition && typeof condition === 'object') {
      const { operator, value } = condition as { operator: string; value: any };
      if (operator === 'gt') return Number(row[key]) > Number(value);
      if (operator === 'eq') return String(row[key]) === String(value);
      return true;
    }
    return String(row[key]) === String(condition);
  });

jest.mock('../db/supabaseRest', () => ({
  DatabaseError: class DatabaseError extends Error {},
  selectRows: jest.fn(async (table: string, options: any = {}) => {
    const rows = (db[table] || []).filter((row) => matches(row, options.filters));
    return rows.slice(0, options.limit || 1000).map((row) => ({ ...row }));
  }),
  selectOne: jest.fn(async (table: string, filters: Record<string, any>) => {
    const row = (db[table] || []).find((candidate) => matches(candidate, filters));
    return row ? { ...row } : null;
  }),
  insertRow: jest.fn(async (table: string, row: Row) => {
    counter += 1;
    const created = { ...row, id: row.id || `${table}-${counter}` };
    db[table] = [...(db[table] || []), created];
    return { ...created };
  }),
  updateRows: jest.fn(async (table: string, filters: Record<string, any>, changes: Row) => {
    const updated: Row[] = [];
    db[table] = (db[table] || []).map((row) => {
      if (!matches(row, filters)) return row;
      const next = { ...row, ...changes };
      updated.push({ ...next });
      return next;
    });
    return updated;
  }),
  deleteRows: jest.fn(async (table: string, filters: Record<string, any>) => {
    const before = (db[table] || []).length;
    db[table] = (db[table] || []).filter((row) => !matches(row, filters));
    return before - (db[table] || []).length;
  }),
}));

import { validateProduct } from '../validations/ProductValidation';
import { productService } from '../services/ProductService';

const payload = {
  name: 'Miel de romarin',
  price: 24,
  description: 'Récolte de printemps, une seule floraison, pot de 500 g.',
  images: ['/images/produits/miel-romarin.jpg'],
  category: 'miel',
  countInStock: 6,
};

beforeEach(() => {
  for (const key of Object.keys(db)) delete db[key];
  counter = 0;
  db.products = [];
});

describe('Validation produit', () => {
  it('conserve le SKU saisi dans le back-office', () => {
    const result = validateProduct({ ...payload, sku: 'MIEL-ROM-500' });
    expect(result.success).toBe(true);
    expect(result.success && result.data.sku).toBe('MIEL-ROM-500');
  });

  it('accepte un produit sans SKU', () => {
    const result = validateProduct(payload);
    expect(result.success).toBe(true);
  });

  it('refuse toujours une fiche incomplète', () => {
    const result = validateProduct({ ...payload, images: [] });
    expect(result.success).toBe(false);
  });

  /**
   * P1-7 : les trois mentions légales (migration 202612060003) sont
   * facultatives et nullables. Le risque exact à couvrir est celui du SKU :
   * un champ absent du schéma est supprimé par zod sans erreur, et la saisie
   * de l'admin n'arrive jamais en base.
   */
  it('conserve les mentions légales saisies', () => {
    const result = validateProduct({
      ...payload,
      allergens: 'Contient des fruits à coque',
      storage: 'À l’abri de la lumière',
      bestBefore: '12 mois après production',
    });
    expect(result.success).toBe(true);
    expect(result.success && result.data.allergens).toBe('Contient des fruits à coque');
    expect(result.success && result.data.storage).toBe('À l’abri de la lumière');
    expect(result.success && result.data.bestBefore).toBe('12 mois après production');
  });

  it('accepte null comme « non déclaré » et ne fabrique aucune valeur', () => {
    const result = validateProduct({ ...payload, allergens: null, storage: null, bestBefore: null });
    expect(result.success).toBe(true);
    expect(result.success && result.data.allergens).toBeNull();
  });

  it('accepte une fiche sans aucune mention légale', () => {
    const result = validateProduct(payload);
    expect(result.success).toBe(true);
    expect(result.success && result.data.allergens).toBeUndefined();
  });
});

describe('Création dans le catalogue', () => {
  it('génère un slug à partir du nom et force isDemo = false', async () => {
    const created = await productService.createProduct({ ...payload, name: 'Huile d’olive Chetoui Bio' });
    expect(created.slug).toBe('huile-d-olive-chetoui-bio');
    expect(created.isDemo).toBe(false);
  });

  it('ignore une tentative de création en produit démo', async () => {
    const created = await productService.createProduct({ ...payload, isDemo: true });
    expect(created.isDemo).toBe(false);
  });

  it('enregistre le SKU transmis', async () => {
    const validated = validateProduct({ ...payload, sku: 'MIEL-ROM-500' });
    const created = await productService.createProduct(validated.success ? validated.data : payload);
    expect(created.sku).toBe('MIEL-ROM-500');
  });

  it('enregistre les mentions légales en base', async () => {
    const validated = validateProduct({ ...payload, allergens: 'Sésame', bestBefore: '9 mois' });
    const created = await productService.createProduct(validated.success ? validated.data : payload);
    expect(created.allergens).toBe('Sésame');
    expect(created.bestBefore).toBe('9 mois');
  });

  it('apparaît immédiatement dans la liste publique', async () => {
    await productService.createProduct(payload);
    const { products, total } = await productService.getProducts(1, 20);
    expect(total).toBe(1);
    expect(products[0].name).toBe('Miel de romarin');
  });

  it('reste absent de la liste publique s’il est démo en base', async () => {
    db.products.push({ id: 'demo-1', name: 'Produit de démonstration', isDemo: true, price: 1, category: 'test', description: 'x' });
    const { total } = await productService.getProducts(1, 20);
    expect(total).toBe(0);
  });

  it('est consultable par son slug (fiche produit)', async () => {
    const created = await productService.createProduct(payload);
    const found = await productService.getProductBySlug(created.slug);
    expect(found.name).toBe('Miel de romarin');
  });

  it('est supprimable puis disparaît de la boutique', async () => {
    const created = await productService.createProduct(payload);
    await productService.deleteProduct(String(created.id));
    expect((await productService.getProducts(1, 20)).total).toBe(0);
  });
});

describe('Modification d’un produit existant', () => {
  it('conserve les champs non saisis dans le formulaire', async () => {
    const created = await productService.createProduct({ ...payload, sku: 'MIEL-ROM-500' });

    // Le formulaire d'édition renvoie la fiche complète (avec le SKU).
    const validated = validateProduct({ ...payload, sku: created.sku, price: 26 });
    expect(validated.success).toBe(true);
    const updated = await productService.updateProduct(
      String(created.id),
      validated.success ? validated.data : {},
    );

    expect(updated.price).toBe(26);
    expect(updated.sku).toBe('MIEL-ROM-500');
  });

  it('refuse de modifier un produit inexistant', async () => {
    await expect(productService.updateProduct('inconnu', payload)).rejects.toMatchObject({
      code: 'PRODUCT_NOT_FOUND',
    });
  });
});
