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

type Filters = Record<string, any>;

/** Filtres PostgREST utilisés par `getAllOrders` : eq, in, or/ilike. */
const matches = (row: Record<string, any>, filters: Filters = {}): boolean => {
  for (const [key, filter] of Object.entries(filters)) {
    const value = row[key] ?? row[key.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`)];
    if (filter && typeof filter === 'object') {
      if (filter.operator === 'in') {
        const list = String(filter.value).split(',');
        if (!list.includes(String(value))) return false;
      } else if (filter.operator === 'ilike') {
        const needle = String(filter.value).replace(/\*/g, '').toLowerCase();
        if (!String(value ?? '').toLowerCase().includes(needle)) return false;
      } else if (filter.operator === 'or') {
        // `(id.ilike.*x*,user_id.in.(u1,u2))`
        const parts = String(filter.value).replace(/^\(|\)$/g, '').split(',');
        const ok = parts.some((part) => {
          const inMatch = part.match(/^(\w+)\.in\.\((.+)\)$/);
          if (inMatch) {
            const [, column, list] = inMatch;
            const actual = row[column] ?? row[column.replace(/_(\w)/g, (_, l: string) => l.toUpperCase())];
            return list.split(',').includes(String(actual));
          }
          const likeMatch = part.match(/^(\w+)\.ilike\.(.*)$/);
          if (likeMatch) {
            const [, column, pattern] = likeMatch;
            const actual = row[column] ?? row[column.replace(/_(\w)/g, (_, l: string) => l.toUpperCase())];
            const needle = pattern.replace(/\*/g, '').toLowerCase();
            return String(actual ?? '').toLowerCase().includes(needle);
          }
          return false;
        });
        if (!ok) return false;
      }
    } else if (String(value) !== String(filter)) {
      return false;
    }
  }
  return true;
};

jest.mock('../db/supabaseRest', () => ({
  // P2-7 : la liste des commandes est paginée par PostgreSQL. Le double simule
  // le même contrat : quelques lignes + le total compté sur l'ensemble filtré.
  selectPage: jest.fn(async (table: string, options: any = {}) => {
    const all = (rows[table] || []).filter((row) => matches(row, options.filters));
    const offset = options.offset || 0;
    const limit = options.limit ?? all.length;
    return { rows: all.slice(offset, offset + limit), total: all.length };
  }),
  selectRows: jest.fn(async (table: string, options: any = {}) => {
    const filter = options.filters?.id;
    if (table === 'app_users' && filter && typeof filter === 'object' && filter.operator === 'in') {
      const ids = String(filter.value).split(',');
      return (rows.app_users || []).filter((user) => ids.includes(String(user.id)));
    }
    return (rows[table] || []).slice(0, options.limit || 1000);
  }),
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

import { getAllOrders, getUserOrders } from '../controllers/OrderController';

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

  it('recherche par référence de commande', async () => {
    const { body } = await run({ search: 'o3' });
    expect(body.pagination.total).toBe(1);
    expect(body.data[0].id).toBe('o3');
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

describe('GET /api/orders/my — pagination SQL (P2-7)', () => {
  it('ne renvoie que la page demandée, avec le total réel du compte', async () => {
    rows.orders = [
      order('o1', 'pending', 'u1'),
      order('o2', 'pending', 'u1'),
      order('o3', 'pending', 'u1'),
      order('o4', 'pending', 'u2'),
    ];
    const { body } = await new Promise<any>((resolve) => {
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
      (getUserOrders as any)({ user: { _id: 'u1' }, query: { page: '2', limit: '2' } }, res);
    });
    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe('o3');
    expect(body.pagination.total).toBe(3);
    expect(body.pagination.pages).toBe(2);
  });
});
