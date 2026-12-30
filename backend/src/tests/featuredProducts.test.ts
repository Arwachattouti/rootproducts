import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

type Row = Record<string, any>;
const db: Record<string, Row[]> = {};

jest.mock('../middleware/RateLimitMiddleware', () => ({
  searchLimiter: (_req: unknown, _res: unknown, next: () => void) => next(),
}));
jest.mock('../db/supabaseRest', () => ({
  selectRows: jest.fn(async (_table: string, options: any = {}) => {
    const rows = (db.products || []).filter((row) =>
      Object.entries(options.filters || {}).every(([key, filter]: [string, any]) => {
        if (filter?.operator === 'in') {
          const values = JSON.parse(`[${String(filter.value).slice(1, -1)}]`) as string[];
          return values.includes(row[key]);
        }
        return row[key] === filter;
      }),
    );
    return rows.slice(0, options.limit).map((row) => ({ ...row }));
  }),
  selectOne: jest.fn(),
}));

import { selectRows, selectOne } from '../db/supabaseRest';
import productRoutes from '../routes/ProductRoutes';

const app = express();
app.use('/api/products', productRoutes);

// Liste explicite : le test protège l'ordre demandé, pas celui de l'API.
const expected = [
  ['harissa-traditionnelle-a-la-vapeur', 'Harissa traditionnelle à la vapeur'],
  ['corete-finement-moulue-mloukhia', 'Corète finement moulue (Mloukhia)'],
  ['sauce-pesto-artisanale', 'Sauce pesto artisanale'],
  ['confiture-aux-agrumes', 'Confiture aux agrumes'],
  ['couscous-complet-de-ble-dur', 'Couscous complet de blé dur'],
  ['cafe-turc-aux-agrumes', 'Café turc aux agrumes'],
  ['miel-naturel-extra', 'Miel naturel extra'],
  ['huile-de-lentisque', 'Huile de lentisque'],
];

beforeEach(() => {
  jest.clearAllMocks();
  db.products = [
    // Plus de 20 articles avant les produits choisis : la pagination ordinaire
    // du catalogue ne doit pas faire disparaître la sélection de l'accueil.
    ...Array.from({ length: 30 }, (_, i) => ({ slug: `autre-${i}`, isDemo: false })),
    ...expected.map(([slug, name], index) => ({
      id: `produit-${index}`,
      _id: `produit-${index}`,
      slug,
      name,
      isDemo: false,
      price: index + 1,
      countInStock: index === 0 ? 0 : 5,
      images: [`/images/${slug}.jpg`],
    })).reverse(),
  ];
});

describe('GET /api/products/featured', () => {
  it('sélectionne les huit vrais produits dans l’ordre demandé, au-delà de la première page', async () => {
    const response = await request(app).get('/api/products/featured').expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.map((product: Row) => product.name)).toEqual(expected.map(([, name]) => name));
    expect(response.body.data[0]).toMatchObject({ _id: 'produit-0', price: 1, countInStock: 0 });
    expect(selectOne).not.toHaveBeenCalled(); // /featured n'est pas interprété comme un ID.
    expect(selectRows).toHaveBeenCalledWith('products', {
      filters: {
        isDemo: false,
        slug: { operator: 'in', value: `(${expected.map(([slug]) => JSON.stringify(slug)).join(',')})` },
      },
      limit: 8,
    });
  });

  it('omet les produits absents ou démo sans les remplacer par d’autres', async () => {
    db.products = db.products.filter((product) => product.slug !== 'sauce-pesto-artisanale');
    db.products.find((product) => product.slug === 'miel-naturel-extra')!.isDemo = true;

    const response = await request(app).get('/api/products/featured').expect(200);
    expect(response.body.data.map((product: Row) => product.slug)).toEqual(
      expected.map(([slug]) => slug).filter((slug) => !['sauce-pesto-artisanale', 'miel-naturel-extra'].includes(slug)),
    );
  });

  it('applique les mêmes règles de photos visibles que le catalogue', async () => {
    const product = db.products.find((row) => row.slug === 'harissa-traditionnelle-a-la-vapeur')!;
    product.images = [
      'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1772568461/images/eicl84j3ai6mce0racfz.jpg',
      '/images/photo-valide.jpg',
    ];
    const response = await request(app).get('/api/products/featured').expect(200);
    expect(response.body.data[0].images).toEqual(['/images/photo-valide.jpg']);
    expect(product.images).toHaveLength(2);
  });

  it('retourne une liste vide lorsque la sélection n’existe plus', async () => {
    db.products = [];
    const response = await request(app).get('/api/products/featured').expect(200);
    expect(response.body.data).toEqual([]);
  });

  it('signale une erreur de lecture plutôt que de renvoyer de faux produits', async () => {
    jest.mocked(selectRows).mockRejectedValueOnce(Object.assign(new Error('Catalogue indisponible'), { status: 503 }));
    const response = await request(app).get('/api/products/featured').expect(503);
    expect(response.body).toMatchObject({ success: false, message: 'Catalogue indisponible' });
    expect(response.body.data).toBeUndefined();
  });
});
