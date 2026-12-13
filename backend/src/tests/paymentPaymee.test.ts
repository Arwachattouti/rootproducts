/**
 * Contrat du paiement en ligne Paymee (P0-8, volet serveur).
 *
 * Constat : la seule suite qui testait le paiement
 * (`src/__tests__/payments/paymee.test.ts`) **ne s'exécute plus** — elle importe
 * `models/OrderModel`, supprimé avec MongoDB, et n'est pas dans le `testMatch`
 * de `npm test`. Pendant ce temps, les règles de sécurité du contrôleur
 * (montant lu en base et non dans la requête, vérification du propriétaire,
 * checksum, anti-rejeu) n'étaient plus vérifiées par rien.
 *
 * Cette suite remplace ce contrat sur la couche réellement déployée (Supabase
 * simulé, aucun appel réseau).
 */

import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import crypto from 'crypto';

const orders: Record<string, any>[] = [];

jest.mock('axios', () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));

jest.mock('../db/supabaseRest', () => ({
  selectOne: jest.fn(async (table: string, filter: Record<string, any>) => {
    if (table !== 'orders') return null;
    return orders.find((order) => order.id === filter.id) || null;
  }),
  selectRows: jest.fn(async (table: string, options: any = {}) => {
    if (table !== 'orders') return [];
    const filters = options.filters || {};
    return orders.filter((order) => {
      if (filters.paymeeToken && order.paymeeToken !== filters.paymeeToken) return false;
      if (filters.id && order.id !== filters.id) return false;
      return true;
    });
  }),
  updateRows: jest.fn(async (table: string, filter: Record<string, any>, patch: Record<string, any>) => {
    const row = orders.find((order) => order.id === filter.id);
    if (!row) return [];
    Object.assign(row, patch);
    return [row];
  }),
  insertRow: jest.fn(async () => ({})),
  deleteRows: jest.fn(async () => true),
}));

import axios from 'axios';
import {
  createPaymeePayment,
  receivePaymeeWebhook,
  verifyPaymeePayment,
} from '../controllers/paymentController';

const TOKEN = 'unit-test-paymee-key';
const ORDER_ID = 'order-1';
const USER_ID = 'user-1';
const PROVIDER_TOKEN = 'provider-token';

const PAYMEE_ENV = {
  PAYMEE_API_TOKEN: TOKEN,
  PAYMEE_MODE: 'sandbox',
  PAYMEE_BASE_URL: 'https://sandbox.paymee.tn/api/v2',
  PAYMEE_VENDOR_ID: '4193',
  FRONTEND_URL: 'https://shop.example.tn',
  API_PUBLIC_URL: 'https://api.example.tn',
};

const savedEnv: Record<string, string | undefined> = {};

const makeResponse = () =>
  ({
    statusCode: 200,
    payload: null as any,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: any) {
      this.payload = body;
      return this;
    },
  }) as any;

const request = (body: any, user: any = { _id: USER_ID, firstName: 'Amina', lastName: 'Ben Salah', email: 'a@b.tn', phone: '+21620123456' }) =>
  ({ body, params: {}, user }) as any;

const checksum = (token: string, paid: boolean) =>
  crypto.createHash('md5').update(`${token}${paid ? '1' : '0'}${TOKEN}`).digest('hex');

const seedOrder = (patch: Record<string, any> = {}) => {
  orders.length = 0;
  orders.push({
    id: ORDER_ID,
    userId: USER_ID,
    total: '42.500',
    status: 'pending',
    isPaid: false,
    paymentMethod: 'cod',
    paymeeToken: null,
    paymeePaymentUrl: null,
    ...patch,
  });
  return orders[0];
};

beforeEach(() => {
  for (const [key, value] of Object.entries(PAYMEE_ENV)) {
    savedEnv[key] = process.env[key];
    process.env[key] = value;
  }
  (axios.post as any).mockReset();
});

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('Création du paiement Paymee', () => {
  it('facture le total lu en base, jamais un montant envoyé par le navigateur', async () => {
    seedOrder();
    (axios.post as any).mockResolvedValue({
      data: { status: true, data: { token: PROVIDER_TOKEN, order_id: ORDER_ID, payment_url: 'https://sandbox.paymee.tn/gateway/x' } },
    });

    const res = makeResponse();
    // Le client prétend 0,01 DT ; la commande vaut 42,500 DT.
    await createPaymeePayment(request({ orderId: ORDER_ID, amount: 0.01 }), res);

    const [, payload] = (axios.post as any).mock.calls[0];
    expect(payload.amount).toBe(42.5);
    expect(res.statusCode).toBe(200);
    expect(res.payload).toEqual({ success: true, paymentUrl: 'https://sandbox.paymee.tn/gateway/x', status: 'pending' });
    expect(orders[0].paymeeToken).toBe(PROVIDER_TOKEN);
  });

  it('refuse une commande qui appartient à un autre client, sans révéler son existence', async () => {
    seedOrder();
    const res = makeResponse();
    await createPaymeePayment(request({ orderId: ORDER_ID }, { _id: 'user-2' }), res);

    expect(res.statusCode).toBe(404);
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('ne recrée pas un paiement déjà réglé', async () => {
    seedOrder({ isPaid: true });
    const res = makeResponse();
    await createPaymeePayment(request({ orderId: ORDER_ID }), res);

    expect(res.statusCode).toBe(409);
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('réutilise le lien existant plutôt que d’en ouvrir un second', async () => {
    seedOrder({ paymeeToken: PROVIDER_TOKEN, paymeePaymentUrl: 'https://sandbox.paymee.tn/gateway/x' });
    const res = makeResponse();
    await createPaymeePayment(request({ orderId: ORDER_ID }), res);

    expect(axios.post).not.toHaveBeenCalled();
    expect(res.payload.paymentUrl).toBe('https://sandbox.paymee.tn/gateway/x');
  });

  it('rejette un lien renvoyé par un autre domaine que Paymee', async () => {
    seedOrder();
    (axios.post as any).mockResolvedValue({
      data: { status: true, data: { token: PROVIDER_TOKEN, order_id: ORDER_ID, payment_url: 'https://evil.example/gateway/x' } },
    });

    const res = makeResponse();
    await createPaymeePayment(request({ orderId: ORDER_ID }), res);

    expect(res.statusCode).toBe(502);
    expect(orders[0].paymeeToken).toBeNull();
  });

  it('répond 503 si Paymee n’est pas configuré, sans rien tenter', async () => {
    seedOrder();
    delete process.env.PAYMEE_API_TOKEN;
    const res = makeResponse();
    await createPaymeePayment(request({ orderId: ORDER_ID }), res);

    expect(res.statusCode).toBe(503);
    expect(axios.post).not.toHaveBeenCalled();
  });
});

describe('Webhook Paymee', () => {
  it('refuse un checksum invalide', async () => {
    seedOrder({ paymentMethod: 'paymee', paymeeToken: PROVIDER_TOKEN });
    const res = makeResponse();
    await receivePaymeeWebhook(
      request({ token: PROVIDER_TOKEN, order_id: ORDER_ID, payment_status: true, amount: 42.5, check_sum: '0'.repeat(32) }),
      res,
    );

    expect(res.statusCode).toBe(401);
    expect(orders[0].isPaid).toBe(false);
  });

  it('encaisse une commande au bon montant et la confirme', async () => {
    seedOrder({ paymentMethod: 'paymee', paymeeToken: PROVIDER_TOKEN });
    const res = makeResponse();
    await receivePaymeeWebhook(
      request({
        token: PROVIDER_TOKEN,
        order_id: ORDER_ID,
        payment_status: true,
        amount: 42.5,
        check_sum: checksum(PROVIDER_TOKEN, true),
      }),
      res,
    );

    expect(res.payload).toEqual({ success: true, status: 'paid' });
    expect(orders[0].isPaid).toBe(true);
    expect(orders[0].status).toBe('confirmed');
  });

  it('refuse un montant incohérent avec la commande', async () => {
    seedOrder({ paymentMethod: 'paymee', paymeeToken: PROVIDER_TOKEN });
    const res = makeResponse();
    await receivePaymeeWebhook(
      request({
        token: PROVIDER_TOKEN,
        order_id: ORDER_ID,
        payment_status: true,
        amount: 1,
        check_sum: checksum(PROVIDER_TOKEN, true),
      }),
      res,
    );

    expect(res.statusCode).toBe(409);
    expect(orders[0].isPaid).toBe(false);
  });

  it('ne rejoue pas un paiement déjà encaissé', async () => {
    seedOrder({ paymentMethod: 'paymee', paymeeToken: PROVIDER_TOKEN, isPaid: true, status: 'confirmed' });
    const res = makeResponse();
    await receivePaymeeWebhook(
      request({
        token: PROVIDER_TOKEN,
        order_id: ORDER_ID,
        payment_status: true,
        amount: 42.5,
        check_sum: checksum(PROVIDER_TOKEN, true),
      }),
      res,
    );

    expect(res.payload).toEqual({ success: true, status: 'paid' });
  });

  it('refuse un token qui ne correspond à aucune commande', async () => {
    seedOrder({ paymentMethod: 'paymee', paymeeToken: 'autre-token' });
    const res = makeResponse();
    await receivePaymeeWebhook(
      request({
        token: PROVIDER_TOKEN,
        order_id: ORDER_ID,
        payment_status: true,
        amount: 42.5,
        check_sum: checksum(PROVIDER_TOKEN, true),
      }),
      res,
    );

    expect(res.statusCode).toBe(404);
    expect(orders[0].isPaid).toBe(false);
  });
});

describe('Vérification depuis le navigateur', () => {
  it('ne confirme rien à partir de la seule redirection', async () => {
    seedOrder({ paymentMethod: 'paymee', paymeeToken: PROVIDER_TOKEN });
    const req = { params: { token: PROVIDER_TOKEN }, user: { _id: USER_ID } } as any;
    const res = makeResponse();

    await verifyPaymeePayment(req, res);

    expect(res.payload).toEqual({ success: true, status: 'pending', orderId: ORDER_ID });
    // La consultation ne doit rien écrire : seul le webhook encaisse.
    expect(orders[0].isPaid).toBe(false);
  });

  it('cache une commande d’un autre client', async () => {
    seedOrder({ paymentMethod: 'paymee', paymeeToken: PROVIDER_TOKEN });
    const req = { params: { token: PROVIDER_TOKEN }, user: { _id: 'user-2' } } as any;
    const res = makeResponse();

    await verifyPaymeePayment(req, res);

    expect(res.statusCode).toBe(404);
  });
});
