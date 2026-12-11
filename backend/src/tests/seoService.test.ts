/**
 * Sitemap / robots.txt : ces deux URL sont lues par les moteurs de recherche
 * et ne peuvent pas dépendre d'une base qui n'existe pas.
 *
 * Historique : `SeoService` interrogeait Mongoose alors que la production
 * tourne sur Supabase. `/sitemap.xml` et `/robots.txt` répondaient 500 pour
 * tous les robots, et le sitemap listait des URL `/products/:id/:slug` qui
 * n'existent pas dans le routeur du frontend (`/product/:id`).
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';

const rows: Record<string, Record<string, any>[]> = {};

jest.mock('../db/supabaseRest', () => ({
  DatabaseError: class DatabaseError extends Error {},
  selectRows: jest.fn(async (table: string) => (rows[table] || []).map((row) => ({ ...row }))),
  selectOne: jest.fn(async (table: string, filters: Record<string, any>) =>
    (rows[table] || []).find((row) => Object.entries(filters).every(([key, value]) => row[key] === value)) || null
  ),
}));

const BASE = 'https://rootproducts.tn';

const loadService = async () => {
  const { seoService } = await import('../services/SeoService');
  return seoService;
};

beforeEach(() => {
  for (const key of Object.keys(rows)) delete rows[key];
});

describe('SeoService.generateSitemap', () => {
  it('liste les pages statiques réelles et les fiches produits au bon format d’URL', async () => {
    rows.products = [
      { id: 'p-1', name: 'Huile d’olive', isDemo: false, updatedAt: '2026-12-01T10:00:00.000Z' },
    ];
    rows.blog_posts = [{ id: 'b-1', isPublished: true, isDemo: false }];

    const seoService = await loadService();
    const xml = await seoService.generateSitemap(BASE);

    expect(xml.startsWith('<?xml')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain(`${BASE}/product/p-1`);
    // L'ancienne forme `/products/:id/:slug` renvoyait 404.
    expect(xml).not.toMatch(/\/products\/p-1\//);
    expect(xml).toContain(`${BASE}/blog/b-1`);
    expect(xml).toContain('2026-12-01');
  });

  it('n’expose jamais un produit de démonstration', async () => {
    rows.products = [{ id: 'demo-1', name: 'Exemple', isDemo: true }];

    const seoService = await loadService();
    const xml = await seoService.generateSitemap(BASE);

    expect(xml).not.toContain('demo-1');
  });

  it('reste valide quand le catalogue est vide', async () => {
    const seoService = await loadService();
    const xml = await seoService.generateSitemap(BASE);

    expect(xml).toContain(`${BASE}/products`);
    expect(xml.trimEnd().endsWith('</urlset>')).toBe(true);
  });

  it('échappe les caractères réservés XML', async () => {
    rows.products = [{ id: 'p&1', name: 'A&B', isDemo: false }];

    const seoService = await loadService();
    const xml = await seoService.generateSitemap(BASE);

    expect(xml).toContain('p%261');
    expect(xml).not.toContain('<loc>https://rootproducts.tn/product/p&1</loc>');
  });
});

describe('SeoService.generateRobotsTxt', () => {
  it('déclare le sitemap et ferme le back-office et le tunnel d’achat', async () => {
    const seoService = await loadService();
    const robots = seoService.generateRobotsTxt(BASE);

    expect(robots).toContain(`Sitemap: ${BASE}/sitemap.xml`);
    for (const path of ['/admin', '/panier', '/paiement', '/account', '/api/']) {
      expect(robots).toContain(`Disallow: ${path}`);
    }
  });
});

describe('SeoService — URLs et slugs', () => {
  it('produit une URL de fiche produit conforme au routeur', async () => {
    const seoService = await loadService();
    expect(seoService.generateProductUrl('abc-123', 'Huile d’olive', BASE)).toBe(`${BASE}/product/abc-123`);
  });

  it('translittère les accents et ne laisse pas de tiret final', async () => {
    const seoService = await loadService();
    expect(seoService.generateSlug('Huile d’olive — Édition spéciale')).toBe('huile-d-olive-edition-speciale');
    expect(seoService.generateSlug('Été 2026')).toBe('ete-2026');
  });

  it('reconnaît un produit en rupture de stock', async () => {
    const seoService = await loadService();
    const schema = seoService.generateProductSchema(
      { id: 'p-1', name: 'Miel', description: 'Miel de fleurs', category: 'Épicerie', countInStock: 0 },
      BASE
    );
    expect((schema.offers as Record<string, any>).availability).toBe('https://schema.org/OutOfStock');
  });
});

/**
 * Garde-fous : la régression corrigée ici (Mongoose non connecté en
 * production) doit rester détectable automatiquement.
 */
describe('Cohérence du dépôt', () => {
  const SRC = resolve(__dirname, '..');

  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((entry) => {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) return entry === '__tests__' ? [] : walk(full);
      return full.endsWith('.ts') ? [full] : [];
    });

  it('aucun fichier de production n’importe encore un modèle Mongoose', () => {
    const offenders = walk(SRC)
      .filter((file) => !file.includes('/tests/'))
      .filter((file) => /from '\.\.?\/(\.\.\/)?models\//.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('le script `npm run seed` pointe vers un fichier existant', () => {
    const pkg = JSON.parse(readFileSync(resolve(__dirname, '../../package.json'), 'utf8'));
    const match = /node (scripts\/[\w.-]+\.js)/.exec(pkg.scripts.seed as string);
    expect(match).not.toBeNull();
    expect(existsSync(resolve(__dirname, '../..', match![1]))).toBe(true);
  });
});
