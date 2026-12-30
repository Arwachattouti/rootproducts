/**
 * Filtres serveur de la liste des commandes du back-office.
 *
 * Le back-office proposait un filtre de statut et une recherche, mais
 * `GET /api/orders` renvoyait toujours la totalité des commandes : la
 * pagination ne correspondait pas au résultat filtré et le compteur affiché
 * à l'admin était faux. Ces tests verrouillent le contrat :
 *   GET /api/orders?status=cancelled&search=amina&page=1&limit=20
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

type Order = Record<string, any>;

const rows: Record<string, Order[]> = {};

jest.mock('../db/supabaseRest', () => ({
  selectRows: jest.fn(async (table: string, options: any = {}) =>
    (rows[table] || []).slice(0, options.limit || 1000),
  ),
  // `populateUsers` lit app_users via selectOne : on reproduit la résolution du compte.
  selectOne: jest.fn(async (table: string, filter: Record<string, any>) => {
    if (table === 'app_users') {
      return (rows.app_users || []).find((user) => user.id === filter.id) || null;
    }
    return null;
  }),
  insertRow: jest.fn(async () => ({})),
  updateRows: jest.fn(async () => []),
  deleteRows: jest.fn(async () => true),
  upsertRow: jest.fn(async () => ({})),
  healthCheck: jest.fn(async () => ({})),
}));

import { getAllOrders } from '../controllers/OrderController';

const run = async (query: Record<string, string>) =>
  new Promise<{ status: number; body: any }>((resolve) => {
    const res = {
      statusCode: 200,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(body: any) {
        resolve({ status: this.statusCode, body });
      },
    };
    (getAllOrders as any)({ query }, res);
  });

const order = (id: string, status: string, userId: string) => ({
  id,
  userId,
  orderNumber: /^o\d+$/.test(id) ? Number(id.slice(1)) : null,
  status,
  total: '10.00',
  createdAt: new Date().toISOString(),
});

beforeEach(() => {
  for (const key of Object.keys(rows)) delete rows[key];
  rows.orders = [
    order('o1', 'pending', 'u1'),
    order('o2', 'cancelled', 'u2'),
    order('o3', 'cancelled', 'u3'),
    order('o4', 'delivered', 'u1'),
  ];
  // Colonnes telles que les renvoie Supabase (snake_case), comme en production.
  rows.app_users = [
    { id: 'u1', first_name: 'Amina', last_name: 'Ben Salah', email: 'amina@demo.roothistory.tn', role: 'client' },
    { id: 'u2', first_name: 'Youssef', last_name: 'Trabelsi', email: 'youssef@demo.roothistory.tn', role: 'client' },
    { id: 'u3', first_name: 'Leila', last_name: 'Mansour', email: 'leila@demo.roothistory.tn', role: 'client' },
  ];
});

describe('GET /api/orders — filtres du back-office', () => {
  it('sans filtre, renvoie toutes les commandes et les comptes associés', async () => {
    const { status, body } = await run({});
    expect(status).toBe(200);
    expect(body.data).toHaveLength(4);
    expect(body.data[0].user.email).toBeTruthy();
    expect(body.pagination.total).toBe(4);
  });

  it('isole les commandes démo sans les supprimer', async () => {
    rows.orders.push({ ...order('demo-1', 'pending', 'u1'), isDemo: true, notes: '[DÉMO] Ne pas expédier.' });
    const real = await run({});
    expect(real.body.pagination.total).toBe(4);
    expect(real.body.data.some((row: Order) => row.id === 'demo-1')).toBe(false);
    const demo = await run({ kind: 'demo' });
    expect(demo.body.data).toHaveLength(1);
    expect(demo.body.data[0]).toMatchObject({ id: 'demo-1', isDemo: true });
    const all = await run({ kind: 'all' });
    expect(all.body.pagination.total).toBe(5);
    expect(rows.orders).toHaveLength(5);
  });

  it('filtre par statut et ajuste le total paginé', async () => {
    const { body } = await run({ status: 'cancelled' });
    expect(body.data).toHaveLength(2);
    expect(body.pagination.total).toBe(2);
    expect(body.data.every((row: Order) => row.status === 'cancelled')).toBe(true);
  });

  it('ignore un statut inconnu plutôt que de renvoyer une liste vide trompeuse', async () => {
    const { body } = await run({ status: 'n_importe_quoi' });
    expect(body.data).toHaveLength(4);
  });

  it('recherche par nom de client, sans tenir compte de la casse', async () => {
    const { body } = await run({ search: 'AMINA' });
    expect(body.pagination.total).toBe(2);
    expect(body.data.every((row: Order) => row.userId === 'u1')).toBe(true);
  });

  it('recherche par e-mail', async () => {
    const { body } = await run({ search: 'youssef@' });
    expect(body.pagination.total).toBe(1);
    expect(body.data[0].id).toBe('o2');
  });

  it('recherche par UUID technique ou par numéro affiché', async () => {
    const byId = await run({ search: 'o3' });
    expect(byId.body.pagination.total).toBe(1);
    expect(byId.body.data[0].id).toBe('o3');
    const byNumber = await run({ search: 'COMMANDE N°3' });
    expect(byNumber.body.pagination.total).toBe(1);
    expect(byNumber.body.data[0]).toMatchObject({ id: 'o3', orderNumber: 3 });
  });

  it('combine statut et recherche', async () => {
    const { body } = await run({ status: 'cancelled', search: 'leila' });
    expect(body.pagination.total).toBe(1);
    expect(body.data[0].id).toBe('o3');
  });

  it('pagine le résultat filtré, pas la liste complète', async () => {
    const { body } = await run({ status: 'cancelled', page: '2', limit: '1' });
    expect(body.data).toHaveLength(1);
    expect(body.pagination.total).toBe(2);
    expect(body.pagination.pages).toBe(2);
  });

  it('renvoie une page vide sans erreur quand aucun résultat ne correspond', async () => {
    const { status, body } = await run({ search: 'personne' });
    expect(status).toBe(200);
    expect(body.data).toEqual([]);
    expect(body.pagination.total).toBe(0);
  });
});
