/**
 * Avis vérifiés : le contrôle d'achat doit être côté serveur.
 *
 * P0-4 (audit du 6 décembre 2026) : n'importe quel compte connecté pouvait noter
 * n'importe quel produit. Ces tests figent les refus attendus — et vérifient
 * qu'aucun avis n'est publié avant une décision de modération.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

/** Doublure de la couche Supabase : chaque test décrit les lignes présentes. */
type Rows = Record<string, any[]>;
let rows: Rows = {};
let rpcCalls: { name: string; params: Record<string, unknown> }[] = [];
let inserted: { table: string; values: Record<string, any> }[] = [];

const productId = '0f8fad5b-d9cb-469f-a165-70867728950e';
const otherProductId = '11111111-2222-3333-4444-555555555555';
const userId = 'user-1';

jest.mock('../db/supabaseRest', () => ({
  toApiRow: (row: Record<string, any>) => row,
  selectOne: jest.fn(async (table: string, filter: Record<string, any>, select?: string) => {
    const found = (rows[table] ?? []).find((row) =>
      Object.entries(filter).every(([key, value]) => row[key] === value),
    );
    return found ?? null;
  }),
  selectRows: jest.fn(async (table: string) => rows[table] ?? []),
  insertRow: jest.fn(async (table: string, values: Record<string, any>) => {
    inserted.push({ table, values });
    const row = { id: `${table}-new`, ...values };
    rows[table] = [...(rows[table] ?? []), row];
    return row;
  }),
  updateRows: jest.fn(async (table: string, filter: Record<string, any>, values: Record<string, any>) => {
    const target = (rows[table] ?? []).find((row) =>
      Object.entries(filter).every(([key, value]) => row[key] === value),
    );
    if (!target) return [];
    Object.assign(target, values);
    return [target];
  }),
  deleteRows: jest.fn(async () => true),
  upsertRow: jest.fn(async () => ({})),
  callRpc: jest.fn(async (name: string, params: Record<string, unknown>) => {
    rpcCalls.push({ name, params });
    return null;
  }),
}));

import { reviewService } from '../services/ReviewService';

const order = (id: string, status: string, items: { product: string }[]) => ({
  id,
  userId,
  status,
  items: items.map((item) => ({ ...item, quantity: 1 })),
});

beforeEach(() => {
  rpcCalls = [];
  inserted = [];
  rows = {
    products: [
      { id: productId, name: 'Mloukhia', is_demo: false },
      { id: otherProductId, name: 'Huile d’olive', is_demo: false },
    ],
    app_users: [
      { id: userId, firstName: 'Ahmed', lastName: 'Ben Salem', email: 'ahmed@example.tn' },
      { id: 'admin-1', firstName: 'ROOT', lastName: 'History', email: 'admin@example.tn' },
    ],
    orders: [order('order-delivered', 'delivered', [{ product: productId }])],
    product_reviews: [],
  };
});

describe('dépôt d’un avis : contrôle d’achat côté serveur', () => {
  it('accepte un avis sur un produit d’une commande livrée, en attente de modération', async () => {
    const { review, message } = await reviewService.createReview({
      userId,
      productId,
      rating: 5,
      comment: 'Excellent produit, livraison rapide.',
    });

    expect(review).toBeTruthy();
    expect(message).toMatch(/après vérification/i);
    const written = inserted.find((entry) => entry.table === 'product_reviews');
    expect(written?.values.status).toBe('pending');
    expect(written?.values.orderId).toBe('order-delivered');
  });

  it('refuse un produit que le client n’a jamais commandé', async () => {
    await expect(
      reviewService.createReview({
        userId,
        productId: otherProductId,
        rating: 5,
        comment: 'Produit que je n’ai pas acheté',
      }),
    ).rejects.toMatchObject({ code: 'REVIEW_PURCHASE_REQUIRED', statusCode: 403 });
    expect(inserted).toHaveLength(0);
  });

  it('refuse un avis tant que la commande n’est pas livrée, en expliquant l’état', async () => {
    rows.orders = [order('order-shipped', 'shipped', [{ product: productId }])];
    await expect(
      reviewService.createReview({
        userId,
        productId,
        rating: 4,
        comment: 'Produit en cours de livraison',
      }),
    ).rejects.toMatchObject({ code: 'REVIEW_ORDER_NOT_DELIVERED' });
    expect(inserted).toHaveLength(0);
  });

  it('refuse un second avis du même client sur le même produit', async () => {
    rows.product_reviews = [
      {
        id: 'review-1',
        productId,
        userId,
        orderId: 'order-delivered',
        rating: 5,
        comment: 'Premier avis déjà déposé',
        status: 'approved',
      },
    ];
    await expect(
      reviewService.createReview({
        userId,
        productId,
        rating: 1,
        comment: 'Je veux changer ma note',
      }),
    ).rejects.toMatchObject({ code: 'REVIEW_ALREADY_EXISTS' });

    const written = inserted.filter((entry) => entry.table === 'product_reviews');
    expect(written).toHaveLength(0);
  });

  it('refuse un produit inexistant', async () => {
    await expect(
      reviewService.createReview({
        userId,
        productId: 'produit-fantome',
        rating: 5,
        comment: 'Avis sur un produit inexistant',
      }),
    ).rejects.toMatchObject({ code: 'PRODUCT_NOT_FOUND' });
  });
});

describe('éligibilité affichée au client', () => {
  it('dit qu’un avis est possible après une commande livrée', async () => {
    const state = await reviewService.eligibility(userId, productId);
    expect(state.canReview).toBe(true);
    expect(state.alreadyReviewed).toBe(false);
    expect(state.deliveredOrderId).toBe('order-delivered');
  });

  it('annonce l’état de la commande en cours plutôt qu’un refus sec', async () => {
    rows.orders = [order('order-confirmed', 'confirmed', [{ product: productId }])];
    const state = await reviewService.eligibility(userId, productId);
    expect(state.canReview).toBe(false);
    expect(state.pendingOrderStatus).toBe('confirmed');
  });

  it('signale un avis déjà déposé', async () => {
    rows.product_reviews = [
      { id: 'review-1', productId, userId, orderId: 'order-delivered', status: 'pending' },
    ];
    const state = await reviewService.eligibility(userId, productId);
    expect(state.alreadyReviewed).toBe(true);
    expect(state.canReview).toBe(false);
  });
});

describe('modération', () => {
  beforeEach(() => {
    rows.product_reviews = [
      {
        id: 'review-1',
        productId,
        userId,
        orderId: 'order-delivered',
        rating: 4,
        comment: 'Très bon produit du terroir.',
        status: 'pending',
      },
    ];
  });

  it('publie et recalcule les notes du produit', async () => {
    const review = await reviewService.moderate({
      reviewId: 'review-1',
      status: 'approved',
      moderatorId: 'admin-1',
    });
    expect(review.status).toBe('approved');
    expect(rpcCalls).toHaveLength(1);
    expect(rpcCalls[0]).toEqual({
      name: 'refresh_product_review_stats',
      params: { p_product_id: productId },
    });
  });

  it('refuse en conservant le motif, sans toucher aux notes', async () => {
    const review = await reviewService.moderate({
      reviewId: 'review-1',
      status: 'rejected',
      moderatorId: 'admin-1',
      rejectionReason: 'Propos injurieux',
    });
    expect(review.status).toBe('rejected');
    expect(review.rejectionReason).toBe('Propos injurieux');
    expect(rpcCalls).toHaveLength(1);
  });

  it('refuse un avis introuvable', async () => {
    await expect(
      reviewService.moderate({ reviewId: 'inconnu', status: 'approved', moderatorId: 'admin-1' }),
    ).rejects.toMatchObject({ code: 'REVIEW_NOT_FOUND' });
  });
});

describe('file de modération', () => {
  it('rend les noms lisibles sans requête par ligne', async () => {
    rows.product_reviews = [
      {
        id: 'review-1',
        productId,
        userId,
        orderId: 'order-delivered',
        rating: 5,
        comment: 'Excellent produit du terroir.',
        status: 'pending',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ];
    const list = await reviewService.listForModeration('pending');
    expect(list).toHaveLength(1);
    expect(list[0].productName).toBe('Mloukhia');
    expect(list[0].userName).toBe('Ahmed Ben Salem');
    // Référence courte : 8 premiers caractères, en majuscules.
    expect(list[0].orderNumber).toBe('order-de'.toUpperCase());
  });

  it('signale une preuve d’achat devenue introuvable', async () => {
    rows.orders = [];
    rows.product_reviews = [
      {
        id: 'review-1',
        productId,
        userId,
        orderId: 'order-supprimee',
        rating: 5,
        comment: 'Excellent produit du terroir.',
        status: 'pending',
      },
    ];
    const list = await reviewService.listForModeration();
    expect(list[0].orderNumber).toBeNull();
  });
});
