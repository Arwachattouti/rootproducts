import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { getCart } from '../controllers/CartController';
import { toApiRow } from '../db/supabaseRest';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';

// PostgREST fictif : le vrai convertisseur et la vraie hydratation sont utilisés.
const app = express();
app.use((req: AuthenticatedRequest, _res, next) => { req.user = { _id: 'client-test' }; next(); });
app.get('/cart', getCart);
const originalFetch = globalThis.fetch;
const originalUrl = process.env.SUPABASE_URL;
const originalSecret = process.env.SUPABASE_SECRET_KEY;
const originalRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
let variations: unknown;
let calls: URL[];

beforeEach(() => {
  variations = [];
  calls = [];
  process.env.SUPABASE_URL = 'https://supabase-fictif.example.test';
  process.env.SUPABASE_SECRET_KEY = 'cle-fictive-de-test';
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  globalThis.fetch = jest.fn(async (input: string | URL | Request) => {
    const url = new URL(String(input));
    calls.push(url);
    if (url.pathname.endsWith('/carts')) return new Response(JSON.stringify([{
      id: 'cart-test', user_id: 'client-test', version: 0,
      items: [{ product: 'produit-test', quantity: 1 }],
    }]), { status: 200 });
    if (url.pathname.endsWith('/products')) return new Response(JSON.stringify([{
      id: 'produit-test', name: 'Produit test', price: 5, count_in_stock: 3,
      variations, images: [], is_demo: false,
    }]), { status: 200 });
    throw new Error('Requête inattendue au PostgREST fictif');
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = originalUrl;
  if (originalSecret === undefined) delete process.env.SUPABASE_SECRET_KEY; else process.env.SUPABASE_SECRET_KEY = originalSecret;
  if (originalRole === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = originalRole;
});

describe('hydratation PostgREST du panier', () => {
  it('transmet explicitement [] pour un produit sans format, sans modifier la ligne', async () => {
    const response = await request(app).get('/cart');
    expect(response.status).toBe(200);
    expect(response.body.unavailableItemsCount).toBe(0);
    expect(response.body.items[0]).toMatchObject({ quantity: 1, product: {
      _id: 'produit-test', price: 5, countInStock: 3, variations: [],
    } });
    expect(calls).toHaveLength(2);
    expect(calls.every((url) => url.searchParams.get('select') === '*')).toBe(true);
    expect(calls.every((url) => url.hostname === 'supabase-fictif.example.test')).toBe(true);
  });

  it('préserve les entrées malformées au lieu de les déguiser en formats valides', async () => {
    variations = [null, 3, [], { weight: 'Grand', price: null, countInStock: 2 }];
    const response = await request(app).get('/cart');
    expect(response.status).toBe(200);
    expect(response.body.items[0].product.variations).toEqual([
      null, 3, [], { _id: 'produit-test-variation-4', weight: 'Grand', price: null, countInStock: 2 },
    ]);
  });

  it('ne remplace par un identifiant synthétique que les identifiants absents, nuls ou vides', () => {
    const result = toApiRow({ id: 'p', variations: [{}, { _id: null }, { _id: '' }, { _id: 0 }, { _id: false }, { _id: ' v ' }] });
    expect(result.variations.map((item: { _id: unknown }) => item._id)).toEqual([
      'p-variation-1', 'p-variation-2', 'p-variation-3', 0, false, ' v ',
    ]);
  });
});
