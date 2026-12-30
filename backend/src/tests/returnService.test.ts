/**
 * Tests du service de retours — **aucune dépendance à MongoDB**.
 *
 * Historiquement `ReturnService` interrogeait MongoDB (`ReturnModel`). En
 * production, aucune base Mongo n'est configurée : chaque appel de l'écran
 * « Retours » attendait 10 s puis levait
 * « Operation `returns.find()` buffering timed out after 10000ms ».
 *
 * Ces tests vérifient que :
 *  1. le service ne charge plus Mongoose (et donc ne peut plus « buffer ») ;
 *  2. il lit et écrit la table Postgres `returns` avec les bonnes colonnes ;
 *  3. les décisions d'approbation/refus respectent les règles métier.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const tables: Record<string, any[]> = {};
const updates: { table: string; filters: any; payload: any }[] = [];
const inserts: { table: string; payload: any }[] = [];

jest.mock('../db/supabaseRest', () => {
  const matches = (row: any, filters: Record<string, any> = {}) =>
    Object.entries(filters).every(([key, value]) => {
      if (value && typeof value === 'object' && value.operator === 'in') {
        const ids = JSON.parse(`[${String(value.value).slice(1, -1)}]`) as string[];
        return ids.includes(row[key]);
      }
      return row[key] === value;
    });

  return {
    selectRows: jest.fn(async (table: string, options: any = {}) =>
      (tables[table] || []).filter((row) => matches(row, options.filters)).slice(0, options.limit || 1000),
    ),
    selectOne: jest.fn(async (table: string, filters: Record<string, any>) =>
      (tables[table] || []).find((row) => matches(row, filters)) || null,
    ),
    insertRow: jest.fn(async (table: string, payload: any) => {
      inserts.push({ table, payload });
      const row = { id: `ret-${inserts.length}`, ...payload };
      tables[table] = [...(tables[table] || []), row];
      return row;
    }),
    updateRows: jest.fn(async (table: string, filters: any, payload: any) => {
      updates.push({ table, filters, payload });
      const target = (tables[table] || []).find((row) => matches(row, filters));
      if (!target) return [];
      Object.assign(target, payload);
      return [target];
    }),
    deleteRows: jest.fn(async () => true),
    upsertRow: jest.fn(async () => ({})),
    healthCheck: jest.fn(async () => ({})),
  };
});

import { returnService } from '../services/ReturnService';
import { selectRows } from '../db/supabaseRest';

const seed = () => {
  for (const key of Object.keys(tables)) delete tables[key];
  updates.length = 0;
  inserts.length = 0;

  tables.orders = [
    { id: 'order-1', userId: 'user-1', status: 'delivered', total: 120.5, orderNumber: 1, invoiceNumber: 'INV-OTHER' },
    { id: 'order-2', userId: 'user-2', status: 'pending', total: 40, orderNumber: 2 },
  ];
  tables.returns = [
    {
      id: 'ret-1',
      orderId: 'order-1',
      userId: 'user-1',
      reason: 'defective',
      status: 'requested',
      refundAmount: 120.5,
      createdAt: '2026-01-01T10:00:00.000Z',
    },
    {
      id: 'ret-2',
      orderId: 'order-2',
      userId: 'user-2',
      reason: 'changed_mind',
      status: 'rejected',
      refundAmount: 40,
      createdAt: '2026-01-02T10:00:00.000Z',
    },
  ];
};

beforeEach(seed);

describe('ReturnService — lecture des retours (Postgres)', () => {
  it('ne dépend plus de Mongoose', () => {
    const fs = jest.requireActual('node:fs') as typeof import('node:fs');
    const source = fs.readFileSync(
      (jest.requireActual('node:path') as typeof import('node:path')).resolve(
        __dirname,
        '../services/ReturnService.ts',
      ),
      'utf8',
    );
    expect(source).not.toMatch(/from '\.\.\/models\/ReturnModel'/);
    expect(source).not.toMatch(/ReturnModel\./);
  });

  it('liste les retours du plus récent au plus ancien, avec commande et client', async () => {
    tables.app_users = [{ id: 'user-1', firstName: 'Amine', lastName: 'Ben Salah', email: 'a@example.tn' }];

    const rows = await returnService.getAllReturns(undefined, 50);

    expect(rows).toHaveLength(2);
    expect(rows[0].id).toBe('ret-1');
    expect(rows[0].order).toEqual({ id: 'order-1', status: 'delivered', total: 120.5 });
    expect(rows[0].orderNumber).toBe(1);
    expect(rows[0].user).toEqual({
      firstName: 'Amine',
      lastName: 'Ben Salah',
      email: 'a@example.tn',
    });
  });

  it('retrouve le bon numéro même si des commandes et comptes non liés précèdent les résultats', async () => {
    tables.orders.unshift({ id: 'unrelated', orderNumber: 99, total: 8 });
    tables.app_users = [
      { id: 'other', firstName: 'Autre' },
      { id: 'user-1', firstName: 'Amine', email: 'a@example.tn' },
      { id: 'user-2', firstName: 'Yasmin', email: 'b@example.tn' },
    ];
    const rows = await returnService.getAllReturns(undefined, 50);
    expect(rows.map((row) => row.orderNumber)).toEqual([1, 2]);
    expect(rows.map((row) => row.user?.firstName)).toEqual(['Amine', 'Yasmin']);
    expect(selectRows).toHaveBeenCalledWith('orders', expect.objectContaining({
      filters: { id: { operator: 'in', value: '("order-1","order-2")' } },
    }));
  });

  it('filtre par statut', async () => {
    const rows = await returnService.getAllReturns({ status: 'requested' }, 50);
    expect(rows.map((row) => row.id)).toEqual(['ret-1']);
  });

  it('ne renvoie jamais undefined pour un client sans compte associé', async () => {
    const rows = await returnService.getCustomerReturns('user-inconnu');
    expect(rows).toEqual([]);
  });

  it('calcule des statistiques exactes', async () => {
    const stats = await returnService.getReturnStats();
    expect(stats.totalReturns).toBe(2);
    expect(stats.pendingReturns).toBe(1);
    expect(stats.rejectedReturns).toBe(1);
    // Un retour refusé ne pèse pas dans le montant à rembourser.
    expect(stats.totalRefundAmount).toBe(120.5);
    expect(stats.returnsByReason).toEqual({ defective: 1, changed_mind: 1 });
  });
});

describe('ReturnService — décisions', () => {
  it('approuve une demande en attente et horodate la décision', async () => {
    const updated = await returnService.approveReturn('ret-1', 'admin-1', 'Colis abîmé');

    expect(updated.status).toBe('approved');
    expect(updated.approvedBy).toBe('admin-1');
    expect(updated.refundStatus).toBe('pending');
    expect(updated.notes).toBe('Colis abîmé');
    expect(updated.approvedAt).toBeTruthy();
    expect(updates[0].table).toBe('returns');
  });

  it('refuse d’approuver deux fois la même demande', async () => {
    await returnService.approveReturn('ret-1', 'admin-1');
    await expect(returnService.approveReturn('ret-1', 'admin-1')).rejects.toThrow(
      /Seules les demandes en attente/,
    );
  });

  it('rejette avec un motif enregistré', async () => {
    const updated = await returnService.rejectReturn('ret-1', 'Hors délai légal', 'admin-1');
    expect(updated.status).toBe('rejected');
    expect(updated.rejectionReason).toBe('Hors délai légal');
  });

  it('rejette une demande déjà traitée', async () => {
    await expect(returnService.rejectReturn('ret-2', 'motif', 'admin-1')).rejects.toThrow(
      /Seules les demandes en attente/,
    );
  });

  it('renvoie une 404 explicite sur un identifiant inconnu (pas un 500)', async () => {
    await expect(returnService.approveReturn('inexistant', 'admin-1')).rejects.toThrow(
      /Demande de retour non trouvée/,
    );
  });
});

describe('ReturnService — création côté client', () => {
  const data = { reason: 'defective' as const, description: 'Verre cassé' };

  it('crée la demande pour une commande livrée du client', async () => {
    tables.returns = [];
    const created = await returnService.createReturnRequest('order-1', 'user-1', data);

    expect(inserts[0].table).toBe('returns');
    expect(inserts[0].payload).toMatchObject({
      orderId: 'order-1',
      userId: 'user-1',
      status: 'requested',
      refundAmount: 120.5,
    });
    expect(created.id).toBeTruthy();
  });

  it('refuse une commande non livrée', async () => {
    await expect(returnService.createReturnRequest('order-2', 'user-2', data)).rejects.toThrow(
      /Seules les commandes livrées/,
    );
  });

  it('refuse la commande d’un autre client', async () => {
    await expect(returnService.createReturnRequest('order-1', 'user-intrus', data)).rejects.toThrow(
      /Vous n’avez pas accès/,
    );
  });

  it('refuse un doublon de demande en cours', async () => {
    await expect(returnService.createReturnRequest('order-1', 'user-1', data)).rejects.toThrow(
      /déjà en cours/,
    );
  });
});
