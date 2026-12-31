import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { getPreviewPublicCatalog } from '../controllers/PreviewCatalogController';
import { previewIsolation } from '../middleware/PreviewIsolation';
import { previewImageUrl, resetPreviewCatalogCache, sanitizePublicProduct } from '../services/PreviewCatalogService';

const app = express();
app.get('/api/preview-catalog', getPreviewPublicCatalog);
app.use(['/api', '/uploads', '/sitemap.xml'], previewIsolation);
const saved = { fetch: global.fetch, vercel: process.env.VERCEL_ENV, isolated: process.env.ISOLATED_PREVIEW };
let upstream: jest.MockedFunction<typeof fetch>;

const row = (id = 'produit-public-exemple') => ({
  id, _id: id, name: `Produit ${id}`, description: 'Description publique fictive', category: 'miel',
  price: 12.345, originalPrice: 14, countInStock: 5, variations: [], isDemo: false,
  images: [
    'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1/images/exemple.jpg',
    'https://autre.invalid/prive.jpg', '/images/produits/laurier.jpg',
  ],
  origin: 'Tunisie', weight: '250 g', ingredients: ['Ingrédient public'], benefits: ['Exemple'],
  rating: 4, reviewCount: 2,
  userId: 'utilisateur-prive', sku: 'reference-privee', location: { latitude: 1, longitude: 2 },
  reviews: [{ name: 'personne-privee', comment: 'avis' }], seo: { secret: 'ne-pas-copier' },
});
const page = (data: unknown[], total = data.length, current = 1) => new Response(JSON.stringify({
  data, pagination: { page: current, limit: 100, total, pages: Math.ceil(total / 100) },
}), { status: 200, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
  resetPreviewCatalogCache();
  process.env.VERCEL_ENV = 'preview';
  delete process.env.ISOLATED_PREVIEW;
  upstream = jest.fn<typeof fetch>();
  global.fetch = upstream;
});
afterEach(() => {
  resetPreviewCatalogCache();
  global.fetch = saved.fetch;
  if (saved.vercel === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = saved.vercel;
  if (saved.isolated === undefined) delete process.env.ISOLATED_PREVIEW; else process.env.ISOLATED_PREVIEW = saved.isolated;
});

describe('catalogue public en lecture seule pour la Preview', () => {
  it('ne transmet ni données privées ni cookies et exclut les fiches démo', async () => {
    upstream.mockResolvedValueOnce(page([row(), { ...row('exemple-cache'), isDemo: true }]));
    const response = await request(app).get('/api/preview-catalog')
      .set('Host', 'apercu.vercel.app').set('Cookie', 'jwt=cookie-fictif')
      .set('Authorization', 'Bearer jeton-fictif').expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body.incomplete).toBe(true);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      _id: 'produit-public-exemple', name: 'Produit produit-public-exemple', price: 12.345, isDemo: false,
      images: ['https://res.cloudinary.com/dxk2lvcjy/image/upload/v1/images/exemple.jpg', '/images/produits/laurier.jpg'],
    });
    for (const secret of ['utilisateur-prive', 'reference-privee', 'personne-privee', 'ne-pas-copier', 'cookie-fictif', 'jeton-fictif']) {
      expect(JSON.stringify(response.body)).not.toContain(secret);
    }
    const [url, options] = upstream.mock.calls[0];
    expect(String(url)).toBe('https://rootproducts.vercel.app/api/products?limit=100&page=1');
    expect(options).toMatchObject({ method: 'GET', credentials: 'omit', redirect: 'error', headers: { Accept: 'application/json' } });
    expect(JSON.stringify(options?.headers)).not.toMatch(/cookie|authorization|jeton|jwt/i);
    await request(app).get('/api/preview-catalog').expect(200);
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it('partage les lectures simultanées et limite les appels vers la boutique', async () => {
    upstream.mockResolvedValueOnce(page([row()]));
    const [first, second] = await Promise.all([
      request(app).get('/api/preview-catalog'), request(app).get('/api/preview-catalog'),
    ]);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it('lit les pages publiques suivantes sans dépasser la limite et sans perte', async () => {
    const items = Array.from({ length: 101 }, (_, index) => row(`produit-${index}`));
    upstream.mockImplementation(async (input) => {
      const pageNumber = Number(new URL(String(input)).searchParams.get('page'));
      return page(items.slice((pageNumber - 1) * 100, pageNumber * 100), 101, pageNumber);
    });
    const response = await request(app).get('/api/preview-catalog').expect(200);
    expect(response.body.data).toHaveLength(101);
    expect(response.body.data[100]._id).toBe('produit-100');
    expect(response.body.incomplete).toBe(false);
    expect(upstream).toHaveBeenCalledTimes(2);
    expect(upstream.mock.calls.map(([url]) => new URL(String(url)).origin)).toEqual([
      'https://rootproducts.vercel.app', 'https://rootproducts.vercel.app',
    ]);
  });

  it('refuse paramètres, écritures, HEAD et routes voisines avant tout appel externe', async () => {
    await request(app).get('/api/preview-catalog?url=https://autre.invalid').expect(400);
    await request(app).head('/api/preview-catalog').expect(405);
    await request(app).post('/api/preview-catalog').send({}).expect(503);
    await request(app).get('/api/preview-catalogue').expect(503);
    await request(app).post('/api/orders').send({}).expect(503);
    await request(app).get('/uploads/document').expect(503);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('ne crée pas de route de lecture supplémentaire en production', async () => {
    process.env.VERCEL_ENV = 'production';
    await request(app).get('/api/preview-catalog').set('Host', 'rootproducts.vercel.app').expect(404);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('signale une erreur amont ou une pagination incohérente sans exposer les détails', async () => {
    upstream.mockRejectedValueOnce(new Error('erreur confidentielle fictive'));
    const failure = await request(app).get('/api/preview-catalog').expect(503);
    expect(failure.body.code).toBe('PREVIEW_CATALOG_UNAVAILABLE');
    expect(JSON.stringify(failure.body)).not.toContain('confidentielle');
    upstream.mockResolvedValueOnce(page([row()], 3));
    await request(app).get('/api/preview-catalog').expect(503);
  });

  it('refuse une réponse amont trop volumineuse même sans en-tête de taille', async () => {
    upstream.mockResolvedValueOnce(new Response('x'.repeat(2 * 1024 * 1024 + 1), { status: 200 }));
    const failure = await request(app).get('/api/preview-catalog').expect(503);
    expect(failure.body.code).toBe('PREVIEW_CATALOG_UNAVAILABLE');
  });

  it('ne prend pas un prix ou un stock malformé pour une valeur valide', () => {
    const result = sanitizePublicProduct({ ...row(), price: 'invalid', countInStock: -2,
      variations: [{ _id: 'variante-1', weight: '250g', price: 'invalid', countInStock: 2 }] });
    expect(result).not.toHaveProperty('price');
    expect(result).not.toHaveProperty('countInStock');
    expect(result).not.toHaveProperty('variations');
    expect(sanitizePublicProduct({ ...row(), isDemo: true })).toBeNull();
    expect(sanitizePublicProduct({ ...row(), isDemo: undefined })).toBeNull();
  });

  it('accepte seulement les images publiques du compte connu ou les fichiers statiques prévus', () => {
    expect(previewImageUrl('/images/produits/laurier.jpg')).toBe('/images/produits/laurier.jpg');
    expect(previewImageUrl('https://res.cloudinary.com/dxk2lvcjy/image/upload/v1/images/a.jpg')).toContain('res.cloudinary.com');
    for (const value of [
      '/images/../prive.jpg', '/uploads/prive.jpg', '//autre.invalid/image.jpg',
      'https://res.cloudinary.com/autre/image/upload/a.jpg',
      'https://res.cloudinary.com/dxk2lvcjy/image/upload/a.jpg?token=prive',
      'https://res.cloudinary.com/dxk2lvcjy/image/upload/a.svg',
      'http://res.cloudinary.com/dxk2lvcjy/image/upload/a.jpg',
      'https://autre.invalid/a.jpg',
    ]) expect(previewImageUrl(value)).toBeNull();
  });
});
