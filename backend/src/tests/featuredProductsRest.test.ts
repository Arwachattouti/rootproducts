import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { productService } from '../services/ProductService';

const oldEnv = {
  url: process.env.SUPABASE_URL,
  secret: process.env.SUPABASE_SECRET_KEY,
  serviceRole: process.env.SUPABASE_SERVICE_ROLE_KEY,
};
const oldFetch = global.fetch;

const restore = (name: string, value: string | undefined) => {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
};

afterEach(() => {
  restore('SUPABASE_URL', oldEnv.url);
  restore('SUPABASE_SECRET_KEY', oldEnv.secret);
  restore('SUPABASE_SERVICE_ROLE_KEY', oldEnv.serviceRole);
  global.fetch = oldFetch;
});

describe('sélection d’accueil via PostgREST', () => {
  it('encode le filtre ciblé et transforme les données de la base avant de les ordonner', async () => {
    process.env.SUPABASE_URL = 'https://example-project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key-never-logged';
    delete process.env.SUPABASE_SECRET_KEY;
    let requestedUrl = '';
    global.fetch = jest.fn(async (url) => {
      requestedUrl = String(url);
      return {
        ok: true,
        text: async () => JSON.stringify([
          { id: 'huile', slug: 'huile-de-lentisque', name: 'Huile de lentisque', is_demo: false, count_in_stock: 3, images: [] },
          { id: 'harissa', slug: 'harissa-traditionnelle-a-la-vapeur', name: 'Harissa traditionnelle à la vapeur', is_demo: false, count_in_stock: 8, images: ['/images/harissa.jpg'] },
        ]),
      } as Response;
    }) as typeof fetch;

    const result = await productService.getFeaturedProducts();
    const url = new URL(requestedUrl);
    expect(url.pathname).toBe('/rest/v1/products');
    expect(url.searchParams.get('is_demo')).toBe('eq.false');
    expect(url.searchParams.get('slug')).toBe('in.("harissa-traditionnelle-a-la-vapeur","corete-finement-moulue-mloukhia","sauce-pesto-artisanale","confiture-aux-agrumes","couscous-complet-de-ble-dur","cafe-turc-aux-agrumes","miel-naturel-extra","huile-de-lentisque")');
    expect(url.searchParams.get('limit')).toBe('8');
    expect(result.map((product) => product._id)).toEqual(['harissa', 'huile']);
    expect(result[0]).toMatchObject({ name: 'Harissa traditionnelle à la vapeur', countInStock: 8, isDemo: false });
  });
});
