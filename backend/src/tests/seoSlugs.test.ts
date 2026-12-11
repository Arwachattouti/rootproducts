/**
 * P1-22 — URL lisibles.
 *
 * Ce que ces tests garantissent :
 *  - le sitemap publie le slug d'un produit quand il existe, l'identifiant
 *    sinon (aucune URL cassée avant que la base ne soit remplie) ;
 *  - le sitemap reste servi même si la colonne `blog_posts.slug` n'existe pas
 *    encore (migration non appliquée) ;
 *  - la recherche par slug dans le service produit retombe sur l'identifiant
 *    uniquement pour une valeur qui a réellement la forme d'un UUID, et ne
 *    renvoie jamais un produit de démonstration.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

type Row = Record<string, any>;

const tables: Record<string, Row[]> = {};
const slugColumnAvailable = { value: true };

// La couche REST réelle convertit les filtres camelCase → snake_case avant
// d'interroger PostgREST, puis les lignes en sens inverse (`toApiRow`).
const toSnake = (key: string) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const toCamel = (key: string) => key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

const apiRow = (row: Row): Row => {
  const result: Row = {};
  for (const [key, value] of Object.entries(row)) result[toCamel(key)] = value;
  if (typeof row.id === 'string') result._id = row.id;
  return result;
};

const matches = (row: Row, filters: Record<string, any> = {}) =>
  Object.entries(filters).every(([key, condition]) => {
    const column = toSnake(key);
    if (condition && typeof condition === 'object') {
      const { operator, value } = condition as { operator: string; value: any };
      if (operator === 'gt') return Number(row[column]) > Number(value);
      if (operator === 'eq') return String(row[column]) === String(value);
      return true;
    }
    return String(row[column]) === String(condition);
  });

jest.mock('../db/supabaseRest', () => ({
  DatabaseError: class DatabaseError extends Error {},
  selectRows: jest.fn(async (table: string, options: any = {}) => {
    if (
      table === 'blog_posts' &&
      !slugColumnAvailable.value &&
      String(options.select || '').includes('slug')
    ) {
      throw new Error('column blog_posts.slug does not exist');
    }
    const rows = (tables[table] || []).filter((row) => matches(row, options.filters));
    return rows.slice(0, options.limit || 1000).map(apiRow);
  }),
  selectOne: jest.fn(async (table: string, filters: Record<string, any>) => {
    const row = (tables[table] || []).find((candidate) => matches(candidate, filters));
    return row ? apiRow(row) : null;
  }),
  insertRow: jest.fn(async (table: string, row: Row) => {
    const created = { ...row, id: row.id || `${table}-1` };
    tables[table] = [...(tables[table] || []), created];
    return { ...created };
  }),
  updateRows: jest.fn(async () => []),
  deleteRows: jest.fn(async () => 0),
  toApiRow: (row: Row) => {
    const result: Row = {};
    for (const [key, value] of Object.entries(row)) {
      result[key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase())] = value;
    }
    if (typeof row.id === 'string') result._id = row.id;
    return result;
  },
}));

jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { SeoService } from '../services/SeoService';
import { productService } from '../services/ProductService';

const UUID = '3f1b8a52-1a2b-4c3d-9e8f-001122334455';

beforeEach(() => {
  for (const key of Object.keys(tables)) delete tables[key];
  slugColumnAvailable.value = true;
  tables.products = [
    { id: UUID, name: 'Huile d’olive', slug: 'huile-olive-extra', is_demo: false },
    { id: 'produit-sans-slug', name: 'Laurier', slug: null, is_demo: false },
    { id: 'produit-demo', name: 'Démo', slug: 'demo', is_demo: true },
  ];
  tables.blog_posts = [
    { id: 'blog-1', slug: 'recolte-des-olives', is_published: true, is_demo: false },
  ];
});

describe('sitemap — URLs par slug', () => {
  it('publie le slug du produit et l’identifiant quand il manque', async () => {
    const xml = await new SeoService().generateSitemap('https://example.tn');
    expect(xml).toContain('/product/huile-olive-extra');
    expect(xml).toContain('/product/produit-sans-slug');
    expect(xml).not.toContain(`/product/${UUID}`);
  });

  it('publie le slug de l’article', async () => {
    const xml = await new SeoService().generateSitemap('https://example.tn');
    expect(xml).toContain('/blog/recolte-des-olives');
    expect(xml).not.toContain('/blog/blog-1');
  });

  it('ne casse pas quand la colonne blog_posts.slug n’existe pas encore', async () => {
    slugColumnAvailable.value = false;
    const xml = await new SeoService().generateSitemap('https://example.tn');
    expect(xml).toContain('<urlset');
    expect(xml).toContain('/blog/blog-1');
  });
});

describe('productService.getProductBySlug — repli sur l’identifiant', () => {
  it('trouve le produit par slug', async () => {
    const product = await productService.getProductBySlug('huile-olive-extra');
    expect(product.name).toBe('Huile d’olive');
  });

  it('retombe sur l’identifiant quand la valeur a la forme d’un UUID', async () => {
    const product = await productService.getProductBySlug(UUID);
    expect(product._id).toBe(UUID);
  });

  it('refuse un slug inconnu qui ne ressemble pas à un identifiant', async () => {
    await expect(productService.getProductBySlug('produit-inexistant')).rejects.toThrow();
  });

  it('ne sert jamais un produit de démonstration', async () => {
    await expect(productService.getProductBySlug('demo')).rejects.toThrow();
  });
});
