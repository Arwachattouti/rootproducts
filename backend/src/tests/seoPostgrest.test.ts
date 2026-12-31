import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { SeoService } from '../services/SeoService';

type Row = Record<string, unknown>;
const rowsByTable: Record<string, Row[]> = {
  products: [
    { id: 'p01', is_demo: false, updated_at: '2026-12-01T12:00:00Z' },
    { id: 'p02', is_demo: false, updated_at: '2026-12-02T12:00:00Z' },
    { id: 'p03-demo', is_demo: true, updated_at: '2026-12-03T12:00:00Z' },
  ],
  blog_posts: [
    { id: 'a01', is_published: true, is_demo: false, updated_at: '2026-12-04T12:00:00Z' },
    { id: 'a02', is_published: false, is_demo: false, updated_at: '2026-12-05T12:00:00Z' },
  ],
  producers: [{ id: 'pr01', slug: 'portrait-test', status: 'published', updated_at: '2026-12-06T12:00:00Z' }],
  workshops: [{ id: 'w01', slug: 'atelier-brouillon', status: 'draft', updated_at: '2026-12-07T12:00:00Z' }],
};
const calls: URL[] = [];
const originalFetch = globalThis.fetch;
const originalUrl = process.env.SUPABASE_URL;
const originalSecret = process.env.SUPABASE_SECRET_KEY;
const originalServiceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;

beforeEach(() => {
  calls.length = 0;
  process.env.SUPABASE_URL = 'https://supabase-fictif.example.test';
  process.env.SUPABASE_SECRET_KEY = 'cle-fictive-de-test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  globalThis.fetch = jest.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input));
    calls.push(url);
    const table = url.pathname.split('/').pop() || '';
    let rows = [...(rowsByTable[table] || [])];
    for (const key of ['is_demo', 'is_published', 'status']) {
      const value = url.searchParams.get(key);
      if (value?.startsWith('eq.')) rows = rows.filter((row) => String(row[key]) === value.slice(3));
    }
    const cursor = url.searchParams.get('id');
    if (cursor?.startsWith('gt.')) rows = rows.filter((row) => String(row.id) > cursor.slice(3));
    rows.sort((a, b) => String(a.id).localeCompare(String(b.id)));
    // PostgREST peut imposer une limite inférieure à celle demandée.
    return new Response(JSON.stringify(rows.slice(0, 1)), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = originalUrl;
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY; else process.env.SUPABASE_SECRET_KEY = originalSecret;
  if (originalServiceRole === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = originalServiceRole;
});

describe('contrat PostgREST du sitemap', () => {
  it('transmet les vrais filtres SQL, pagine par id et convertit les colonnes snake_case', async () => {
    const sitemap = await new SeoService().generateSitemap('https://boutique-test.maison-tunisie.tn');
    expect(sitemap).toContain('/product/p01');
    expect(sitemap).toContain('/product/p02');
    expect(sitemap).toContain('/blog/a01');
    expect(sitemap).toContain('/producteurs/portrait-test');
    expect(sitemap).not.toMatch(/p03-demo|\/blog\/a02|atelier-brouillon/);
    expect(sitemap).toContain('<lastmod>2026-12-01</lastmod>');
    const products = calls.filter((url) => url.pathname.endsWith('/products'));
    expect(products).toHaveLength(3);
    expect(products[0].searchParams.get('is_demo')).toBe('eq.false');
    expect(products[0].searchParams.get('order')).toBe('id.asc');
    expect(products[0].searchParams.get('limit')).toBe('500');
    expect(products[1].searchParams.get('id')).toBe('gt.p01');
    expect(products[2].searchParams.get('id')).toBe('gt.p02');
    const article = calls.find((url) => url.pathname.endsWith('/blog_posts'))!;
    expect(article.searchParams.get('is_published')).toBe('eq.true');
    expect(article.searchParams.get('is_demo')).toBe('eq.false');
    expect(calls.every((url) => url.hostname === 'supabase-fictif.example.test')).toBe(true);
  });
});
