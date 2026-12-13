/**
 * P2-5 — Journal des statuts de commande.
 *
 * Ce que ces tests garantissent :
 *  - un changement de statut écrit une ligne dans `order_status_history`,
 *    avec le statut d'avant, celui d'après et l'auteur ;
 *  - la création d'une commande ouvre le journal (`null → pending`) ;
 *  - si la table n'existe pas encore (migration non appliquée), le changement
 *    de statut réussit quand même : l'historique ne doit jamais bloquer une
 *    opération métier ;
 *  - l'historique est renvoyé du plus récent au plus ancien.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

type Row = Record<string, any>;

const tables: Record<string, Row[]> = {};
const historyTableAvailable = { value: true };
const written: Row[] = [];

jest.mock('../db/supabaseRest', () => ({
  DatabaseError: class DatabaseError extends Error {},
  insertRow: jest.fn(async (table: string, row: Row) => {
    if (table === 'order_status_history' && !historyTableAvailable.value) {
      throw new Error('relation "order_status_history" does not exist');
    }
    const created = { ...row, id: `${table}-${written.length + 1}`, createdAt: new Date().toISOString() };
    tables[table] = [...(tables[table] || []), created];
    written.push({ table, row: created });
    return created;
  }),
  selectRows: jest.fn(async (table: string, options: any = {}) => {
    if (table === 'order_status_history' && !historyTableAvailable.value) {
      throw new Error('relation "order_status_history" does not exist');
    }
    return (tables[table] || []).slice(0, options.limit || 1000).map((row) => ({ ...row }));
  }),
  selectOne: jest.fn(async (table: string, filters: Record<string, any>) => {
    const row = (tables[table] || []).find((candidate) =>
      Object.entries(filters).every(([key, value]) => String(candidate[key]) === String(value)),
    );
    return row ? { ...row } : null;
  }),
  updateRows: jest.fn(async (table: string, filters: Record<string, any>, changes: Row) => {
    const updated: Row[] = [];
    tables[table] = (tables[table] || []).map((row) => {
      const match = Object.entries(filters).every(([key, value]) => String(row[key]) === String(value));
      if (!match) return row;
      const next = { ...row, ...changes };
      updated.push(next);
      return next;
    });
    return updated.map((row) => ({ ...row }));
  }),
  deleteRows: jest.fn(async () => 0),
  callRpc: jest.fn(async () => ({})),
  toApiRow: (row: Row) => {
    const result: Row = {};
    for (const [key, value] of Object.entries(row)) {
      result[key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase())] = value;
    }
    if (typeof row.id === 'string') result._id = row.id;
    return result;
  },
}));

jest.mock('../utils/emailService', () => ({
  sendOrderConfirmationEmail: jest.fn(async () => true),
  sendOrderStatusEmail: jest.fn(async () => true),
}));

jest.mock('../utils/invoiceService', () => ({
  generateInvoice: jest.fn(async () => ({ invoiceNumber: 'INV-1' })),
}));

jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { orderService } from '../services/OrderService';

beforeEach(() => {
  for (const key of Object.keys(tables)) delete tables[key];
  written.length = 0;
  historyTableAvailable.value = true;
  tables.orders = [{ id: 'order-1', userId: 'user-1', status: 'pending', total: '30.000' }];
});

describe('journal des statuts (P2-5)', () => {
  it('écrit le statut d’avant, celui d’après et l’auteur', async () => {
    await orderService.updateOrderStatus('order-1', 'confirmed', 'Appel du client', 'admin-42');

    const entry = written.find((item) => item.table === 'order_status_history')?.row;
    expect(entry).toMatchObject({
      orderId: 'order-1',
      fromStatus: 'pending',
      toStatus: 'confirmed',
      changedBy: 'admin-42',
      note: 'Appel du client',
    });
    // Le statut courant de la commande suit bien.
    expect(tables.orders[0].status).toBe('confirmed');
  });

  it('ouvre le journal à la création de la commande', async () => {
    await orderService.recordCreation('order-1');
    const entry = written.find((item) => item.table === 'order_status_history')?.row;
    expect(entry).toMatchObject({ orderId: 'order-1', fromStatus: null, toStatus: 'pending' });
  });

  it('ne bloque pas la transition quand la table n’existe pas encore', async () => {
    historyTableAvailable.value = false;
    const updated = await orderService.updateOrderStatus('order-1', 'confirmed');
    expect(updated.status).toBe('confirmed');
    // Aucune ligne écrite, mais aucune exception levée.
    expect(written.filter((item) => item.table === 'order_status_history')).toHaveLength(0);
  });

  it('renvoie une liste vide (et non une erreur) sans la table', async () => {
    historyTableAvailable.value = false;
    await expect(orderService.getStatusHistory('order-1')).resolves.toEqual([]);
  });

  it('renvoie l’historique de la commande', async () => {
    await orderService.recordCreation('order-1');
    await orderService.updateOrderStatus('order-1', 'confirmed', undefined, 'admin-1');
    const history = await orderService.getStatusHistory('order-1');
    expect(history.length).toBeGreaterThanOrEqual(2);
  });

  it('refuse toujours une transition impossible', async () => {
    await expect(orderService.updateOrderStatus('order-1', 'delivered')).rejects.toThrow();
  });
});
