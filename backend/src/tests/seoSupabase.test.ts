import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

type Row = Record<string, any>;
const tables: Record<string, Row[]> = {};
let pageCap = 500;
let ignorePublicationFilters = false;
let unavailableTable = '';

jest.mock('../db/supabaseRest', () => ({
  selectRows: jest.fn(async (table: string, options: any = {}) => {
    if (table === unavailableTable) throw new Error('database unavailable');
    let rows = [...(tables[table] || [])];
    for (const [key, value] of Object.entries(options.filters || {})) {
      if (key === 'id' && typeof value === 'object' && value !== null && 'value' in value) {
        rows = rows.filter((row) => row.id > (value as { value: string }).value);
      } else if (!ignorePublicationFilters) {
        rows = rows.filter((row) => row[key] === value);
      }
    }
    rows.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    return rows.slice(0, Math.min(options.limit || 1000, pageCap)).map((row) => ({ ...row }));
  }),
  selectOne: jest.fn(async (table: string, filters: Record<string, unknown>) => {
    if (table === unavailableTable) throw new Error('database unavailable');
    return (tables[table] || []).find((row) => Object.entries(filters).every(([key, value]) => row[key] === value)) || null;
  }),
  insertRow: jest.fn(), updateRows: jest.fn(), deleteRows: jest.fn(),
}));

import { normalizeCanonicalOrigin } from '../config/canonical';
import { generateRobotsTxt, generateSitemap } from '../controllers/SeoController';
import { selectRows } from '../db/supabaseRest';
import seoRoutes from '../routes/SeoRoutes';
import blogRoutes from '../routes/BlogRoutes';

const app = express();
app.use(express.json());
app.get('/sitemap.xml', generateSitemap);
app.get('/robots.txt', generateRobotsTxt);
app.use('/api/seo', seoRoutes);
app.use('/api/blogs', blogRoutes);
const origin = 'https://boutique-test.maison-tunisie.tn'; // Fictif, jamais contacté.

beforeEach(() => {
  jest.clearAllMocks();
  process.env.CANONICAL_SITE_URL = origin;
  process.env.FRONTEND_URL = 'https://ancien-domaine.tn';
  pageCap = 500;
  ignorePublicationFilters = false;
  unavailableTable = '';
  tables.products = [
    { id: 'p&1', _id: 'p&1', isDemo: false, name: 'Produit réel', description: 'Description', category: 'miel', images: ['/images/miel.jpg'], price: 7, countInStock: 2, variations: [], updatedAt: '2026-12-29T12:00:00Z' },
    { id: 'p-demo', _id: 'p-demo', isDemo: true, name: 'Démo', description: 'Démo', category: 'test', images: [], price: 1, countInStock: 1 },
  ];
  tables.blog_posts = [
    { id: 'a-real', isPublished: true, isDemo: false, publishedAt: '2026-12-20T08:00:00Z', updatedAt: '2026-12-28T12:00:00Z' },
    { id: 'a-draft', isPublished: false, isDemo: false },
    { id: 'a-demo', isPublished: true, isDemo: true },
  ];
  tables.producers = [
    { id: 'pr-real', slug: 'portrait-public', status: 'published', updatedAt: '2026-12-27T12:00:00Z' },
    { id: 'pr-draft', slug: 'portrait-brouillon', status: 'draft' },
  ];
  tables.workshops = [
    { id: 'w-real', slug: 'atelier-public', status: 'published', updatedAt: '2026-12-26T12:00:00Z' },
    { id: 'w-draft', slug: 'atelier-brouillon', status: 'draft' },
    { id: 'w-cancel', slug: 'atelier-annule', status: 'cancelled' },
  ];
});

describe('origine SEO explicite', () => {
  it.each([
    '', 'http://boutique.tn', 'https://root-history.example', 'https://example.org',
    'https://sous.example.com', 'https://local.test', 'https://localhost', 'https://127.0.0.1',
    'https://user:pass@boutique.tn', 'https://boutique.tn/chemin', 'https://boutique.tn/?x=1',
    'https://boutique.tn/#partie', 'https://boutique.tn.',
  ])('refuse une origine absente, réservée ou invalide : %s', (value) => {
    expect(normalizeCanonicalOrigin(value)).toBeNull();
  });

  it('normalise une origine HTTPS configurée sans chemin', () => {
    expect(normalizeCanonicalOrigin(' https://Boutique.Maison-Tunisie.tn:443/ ')).toBe('https://boutique.maison-tunisie.tn');
  });

  it('ne déduit jamais le domaine de FRONTEND_URL ou de Host', async () => {
    delete process.env.CANONICAL_SITE_URL;
    const sitemap = await request(app).get('/sitemap.xml').set('Host', 'host-non-fiable.tn');
    expect(sitemap.status).toBe(503);
    expect(sitemap.headers['cache-control']).toBe('no-store');
    expect(sitemap.text).not.toContain('host-non-fiable');
    expect(sitemap.text).not.toContain('ancien-domaine');
    expect(selectRows).not.toHaveBeenCalled();
    const robots = await request(app).get('/robots.txt').set('Host', 'host-non-fiable.tn');
    expect(robots.status).toBe(200);
    expect(robots.headers['cache-control']).toBe('no-store');
    expect(robots.text).not.toMatch(/^Sitemap:/m);
    expect(robots.text).not.toContain('ancien-domaine');
    const schema = await request(app).get('/api/seo/organization/schema');
    expect(schema.status).toBe(503);
    expect(schema.body.code).toBe('CANONICAL_ORIGIN_UNAVAILABLE');
    expect(schema.headers['cache-control']).toBe('no-store');
  });
});

describe('sitemap Supabase et contenus publiés', () => {
  it('utilise les routes existantes et exclut démonstrations, brouillons et annulations', async () => {
    // Simule une source qui ne respecte pas les filtres : seconde protection en application.
    ignorePublicationFilters = true;
    const response = await request(app).get('/sitemap.xml').set('Host', 'host-non-fiable.tn');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/xml/);
    expect(response.text).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
    expect(response.text).toContain(`<loc>${origin}/product/p%261</loc>`);
    expect(response.text).toContain(`<loc>${origin}/blog/a-real</loc>`);
    expect(response.text).toContain(`<loc>${origin}/producteurs/portrait-public</loc>`);
    expect(response.text).toContain(`<loc>${origin}/ateliers/atelier-public</loc>`);
    expect(response.text).toContain('<lastmod>2026-12-29</lastmod>');
    expect(response.text).not.toMatch(/p-demo|a-draft|a-demo|portrait-brouillon|atelier-brouillon|atelier-annule|host-non-fiable/);
    expect(response.text).not.toMatch(/\/partenaires|\/apercu|\/admin|\/products\/p/);
    expect(response.text).toMatch(/<\/urlset>$/);
    expect(selectRows).toHaveBeenCalledWith('products', expect.objectContaining({ filters: { isDemo: false } }));
    expect(selectRows).toHaveBeenCalledWith('blog_posts', expect.objectContaining({ filters: { isPublished: true, isDemo: false } }));
  });

  it('parcourt plusieurs pages, même si PostgREST réduit la limite de réponse', async () => {
    pageCap = 73;
    tables.products = Array.from({ length: 1105 }, (_, index) => ({
      id: `produit-${String(index).padStart(4, '0')}`, isDemo: false, updatedAt: '2026-12-29T12:00:00Z',
    }));
    const response = await request(app).get('/sitemap.xml');
    expect(response.status).toBe(200);
    expect(response.text).toContain(`<loc>${origin}/product/produit-0000</loc>`);
    expect(response.text).toContain(`<loc>${origin}/product/produit-1104</loc>`);
    expect((response.text.match(/<loc>/g) || []).length).toBe(1105 + 10 + 1 + 1 + 1);
    expect((selectRows as jest.MockedFunction<typeof selectRows>).mock.calls.filter(([table]) => table === 'products').length).toBeGreaterThan(10);
  });

  it('échoue sans cache plutôt que de servir un sitemap partiel si une table échoue', async () => {
    unavailableTable = 'blog_posts';
    const response = await request(app).get('/sitemap.xml');
    expect(response.status).toBe(503);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.text).not.toContain('<urlset');
  });

  it('annonce seulement le sitemap du domaine configuré dans robots.txt', async () => {
    const response = await request(app).get('/robots.txt').set('Host', 'host-non-fiable.tn');
    expect(response.status).toBe(200);
    expect(response.text).toContain(`Sitemap: ${origin}/sitemap.xml`);
    expect(response.text).toContain('Disallow: /api/');
    expect(response.text).not.toContain('host-non-fiable');
  });

  it('ne référence jamais les articles démo ou en brouillon par les routes publiques', async () => {
    const list = await request(app).get('/api/blogs');
    expect(list.body.map((row: Row) => row.id)).toEqual(['a-real']);
    expect(list.body[0]).toMatchObject({ publishedAt: '2026-12-20T08:00:00Z', date: '2026-12-20T08:00:00Z' });
    const detail = await request(app).get('/api/blogs/a-real');
    expect(detail.status).toBe(200);
    expect(detail.body.date).toBe('2026-12-20T08:00:00Z');
    expect((await request(app).get('/api/blogs/a-draft')).status).toBe(404);
    expect((await request(app).get('/api/blogs/a-demo')).status).toBe(404);
  });

  it('signale une panne de la base plutôt que de prétendre qu’un article manque', async () => {
    unavailableTable = 'blog_posts';
    const list = await request(app).get('/api/blogs');
    const detail = await request(app).get('/api/blogs/a-real');
    expect(list.status).toBe(503);
    expect(detail.status).toBe(503);
    expect(detail.body.message).toMatch(/temporairement indisponible/i);
    expect(JSON.stringify(detail.body)).not.toContain('database unavailable');
  });

  it('ne déduit ni rupture ni note lorsque les données manquent', async () => {
    tables.products[0].countInStock = null;
    tables.products[0].reviewCount = 2;
    tables.products[0].rating = null;
    const response = await request(app).get('/api/seo/product/p%261/schema');
    expect(response.status).toBe(200);
    expect(response.body.data.offers.price).toBe('7');
    expect(response.body.data.offers.availability).toBeUndefined();
    expect(response.body.data.aggregateRating).toBeUndefined();
  });

  it.each([undefined, null, '', 'abc', '0x10', -1, 0.5, 2_147_483_648])(
    'omet la disponibilité d’un stock absent ou invalide : %s', async (stock) => {
      tables.products[0].countInStock = stock;
      const response = await request(app).get('/api/seo/product/p%261/schema');
      expect(response.status).toBe(200);
      expect(response.body.data.offers.price).toBe('7');
      expect(response.body.data.offers.availability).toBeUndefined();
    },
  );

  it.each([[0, 'OutOfStock'], [2, 'InStock'], ['2', 'InStock']] as const)(
    'reflète un stock réel %s', async (stock, availability) => {
      tables.products[0].countInStock = stock;
      const response = await request(app).get('/api/seo/product/p%261/schema');
      expect(response.body.data.offers.availability).toBe(`https://schema.org/${availability}`);
    },
  );

  it('publie un montant valide même lorsque sa multiplication binaire par mille est imprécise', async () => {
    tables.products[0].price = 67834080.077;
    const response = await request(app).get('/api/seo/product/p%261/schema');
    expect(response.body.data.offers.price).toBe('67834080.077');
  });

  it.each([-1, '0x10', 1.2345])('ne publie pas le prix invalide du premier format : %s', async (price) => {
    tables.products[0].variations = [{ _id: 'format-1', price, countInStock: 2 }];
    const response = await request(app).get('/api/seo/product/p%261/meta');
    expect(response.status).toBe(200);
    expect(response.body.data.schema.offers).toBeUndefined();
    expect(response.body.data.openGraph['product:price:amount']).toBeUndefined();
  });

  it('reprend le prix produit pour un prix de format NULL sans masquer un zéro explicite', async () => {
    tables.products[0].variations = [{ _id: 'format-1', price: null, countInStock: 2 }];
    const fallback = await request(app).get('/api/seo/product/p%261/meta');
    expect(fallback.body.data.schema.offers.price).toBe('7');
    expect(fallback.body.data.openGraph['product:price:amount']).toBe('7');
    tables.products[0].variations[0].price = 0;
    const zero = await request(app).get('/api/seo/product/p%261/meta');
    expect(zero.body.data.schema.offers.price).toBe('0');
  });

  it.each([
    { label: 'absents', value: undefined }, { label: 'null', value: null }, { label: 'objet', value: {} },
    { label: 'élément null', value: [null, { _id: 'v', price: 12, countInStock: 2 }] },
    { label: 'identifiant absent', value: [{ price: 12, countInStock: 2 }] },
    { label: 'identifiant avec espaces', value: [{ _id: ' v ', price: 12, countInStock: 2 }] },
    { label: 'poids non textuel', value: [{ _id: 'v', weight: {}, price: 12, countInStock: 2 }] },
    { label: 'identifiants dupliqués', value: [{ _id: 'v', price: 12, countInStock: 2 }, { _id: 'v', price: 15, countInStock: 2 }] },
  ])('omet prix et disponibilité pour des formats malformés : $label', async ({ value }) => {
    tables.products[0].variations = value;
    const response = await request(app).get('/api/seo/product/p%261/meta');
    expect(response.status).toBe(200);
    expect(response.body.data.schema.offers).toBeUndefined();
    expect(response.body.data.openGraph['product:price:amount']).toBeUndefined();
  });

  it('les données produit, Open Graph et JSON-LD utilisent /product/:id et masquent les démos', async () => {
    tables.products[0].variations = [{ _id: 'format-1', price: 12.5, countInStock: 0 }, { _id: 'format-2', price: 15, countInStock: 4 }];
    const meta = await request(app).get('/api/seo/product/p%261/meta');
    expect(meta.status).toBe(200);
    expect(meta.headers['cache-control']).toBe('no-store');
    expect(meta.body.data.canonical).toBe(`${origin}/product/p%261`);
    expect(meta.body.data.openGraph['og:url']).toBe(`${origin}/product/p%261`);
    expect(meta.body.data.schema.offers.url).toBe(`${origin}/product/p%261`);
    expect(meta.body.data.schema.offers.price).toBe('12.5');
    expect(meta.body.data.schema.offers.availability).toBe('https://schema.org/OutOfStock');
    expect(meta.body.data.openGraph['product:price:amount']).toBe('12.5');
    expect(meta.body.data.schema.offers.seller).toBeUndefined();
    expect(meta.body.data.schema.brand).toBeUndefined();
    expect((await request(app).get('/api/seo/product/p-demo/schema')).status).toBe(404);
    expect((await request(app).get('/api/seo/product/p-demo/meta')).status).toBe(404);
    expect((await request(app).get('/api/seo/health')).status).toBe(401);
  });
});
