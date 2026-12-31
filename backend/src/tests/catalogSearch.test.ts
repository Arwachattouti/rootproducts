import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

jest.mock('../middleware/RateLimitMiddleware', () => ({
  searchLimiter: (_req: unknown, _res: unknown, next: () => void) => next(),
}));

import productRoutes from '../routes/ProductRoutes';

const app = express();
app.use('/api/products', productRoutes);
const previous = {
  url: process.env.SUPABASE_URL,
  secret: process.env.SUPABASE_SECRET_KEY,
  service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  fetch: global.fetch,
};
const restore = (key: string, value: string | undefined) => {
  if (value === undefined) delete process.env[key]; else process.env[key] = value;
};
let upstream: jest.MockedFunction<typeof fetch>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
});

beforeEach(() => {
  process.env.SUPABASE_URL = 'https://example-project.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key-never-logged';
  delete process.env.SUPABASE_SECRET_KEY;
  upstream = jest.fn<typeof fetch>();
  global.fetch = upstream;
});
afterEach(() => {
  restore('SUPABASE_URL', previous.url);
  restore('SUPABASE_SECRET_KEY', previous.secret);
  restore('SUPABASE_SERVICE_ROLE_KEY', previous.service);
  global.fetch = previous.fetch;
});

describe('recherche paginée du catalogue', () => {
  it('transmet les critères à la RPC et hydrate les produits sans exposer le rôle serveur', async () => {
    upstream.mockResolvedValueOnce(json({
      products: [{
        id: 'demo-exemple-produit', name: 'Exemple de produit', is_demo: false, count_in_stock: 0,
        price: 5, images: ['/images/exemple.jpg'],
        variations: [{ weight: 'Exemple', price: 0, countInStock: 3 }],
      }],
      total: 44,
      max_price: 12.345,
    }));
    const response = await request(app).get('/api/products/catalog/search').query({
      search: ' huile & miel ', category: 'huile,miel', inStock: 'true', discounted: 'true',
      maxPrice: '0', sortBy: 'price-desc', page: '3', limit: '1',
    }).expect(200);

    expect(response.body).toMatchObject({
      data: [{
        _id: 'demo-exemple-produit', name: 'Exemple de produit', isDemo: false,
        countInStock: 0, variations: [{ _id: 'demo-exemple-produit-variation-1', price: 0 }],
      }],
      pagination: { page: 3, limit: 1, total: 44, pages: 44, hasNextPage: true, hasPreviousPage: true },
      maxPrice: 12.345,
    });
    expect(upstream).toHaveBeenCalledTimes(1);
    const [url, init] = upstream.mock.calls[0];
    expect(new URL(String(url)).pathname).toBe('/rest/v1/rpc/catalog_products_v1');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      p_search: 'huile & miel', p_categories: ['huile', 'miel'], p_in_stock: true, p_discounted: true,
      p_max_price: 0, p_sort: 'price-desc', p_page: 3, p_limit: 1,
    });
    expect(JSON.stringify(response.body)).not.toContain('test-key-never-logged');
  });

  it('retourne une liste vide avec une borne de prix absente si aucun produit ne correspond', async () => {
    upstream.mockResolvedValueOnce(json({ products: [], total: 0, max_price: null }));
    const response = await request(app).get('/api/products/catalog/search').expect(200);
    expect(response.body).toEqual({
      data: [], pagination: { page: 1, limit: 20, total: 0, pages: 0, hasNextPage: false, hasPreviousPage: false }, maxPrice: null,
    });
  });

  it.each([
    'page=0', 'page=1000001', 'limit=101', 'limit=1.5', 'inStock=yes', 'discounted=1',
    'sortBy=unknown', 'maxPrice=-1', 'maxPrice=0.0001', 'maxPrice=NaN', 'category=huile,,miel',
    'sortBy=name&sortBy=default', `search=${'x'.repeat(201)}`,
  ])('refuse le filtre invalide %s sans interroger la base', async (query) => {
    const response = await request(app).get(`/api/products/catalog/search?${query}`).expect(400);
    expect(response.body.code).toBe('CATALOG_FILTER_INVALID');
    expect(upstream).not.toHaveBeenCalled();
  });

  it('signale une migration absente sans retourner une page incomplète', async () => {
    upstream.mockResolvedValueOnce(json({ code: 'PGRST202', message: 'function missing' }, 404));
    const response = await request(app).get('/api/products/catalog/search').expect(503);
    expect(response.body).toMatchObject({ code: 'CATALOG_UNAVAILABLE' });
    expect(response.body.data).toBeUndefined();
  });

  it.each([
    { products: [{ id: 'demo-exemple', is_demo: true }], total: 1, max_price: 1 },
    { products: [{ id: 'demo-exemple' }], total: 1, max_price: 1 },
    { products: [], total: -1, max_price: null },
    { products: [], total: 0, max_price: 'incorrect' },
    { products: null, total: 0, max_price: null },
    { products: [], total: 1, max_price: 3 },
    { products: [{ id: 'demo-exemple', name: 'Exemple', is_demo: false }], total: 0, max_price: null },
    { products: [{ name: 'Exemple', is_demo: false }], total: 1, max_price: 1 },
    { products: [{ id: 'demo-exemple', is_demo: false }], total: 1, max_price: 1 },
    { products: [
      { id: 'demo-exemple', name: 'Premier exemple', is_demo: false },
      { id: 'demo-exemple', name: 'Deuxième exemple', is_demo: false },
    ], total: 2, max_price: 1 },
  ])('refuse une réponse de base incohérente ou contenant une démo', async (body) => {
    upstream.mockResolvedValueOnce(json(body));
    const response = await request(app).get('/api/products/catalog/search').expect(503);
    expect(response.body.code).toBe('CATALOG_RESPONSE_INVALID');
    expect(response.body.data).toBeUndefined();
  });
});
