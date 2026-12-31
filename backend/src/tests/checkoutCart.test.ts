import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { Readable } from 'stream';

const USER_ID = 'c37b2116-3e7b-4a6a-b052-355b18a70aad';
const ADMIN_ID = '1ff39ecb-51de-49ac-965b-934e6c71ee87';
const PRODUCT_ID = 'dac409fb-7f63-41ea-b4b8-d4884f909ac5';
const VARIATION_ID = `${PRODUCT_ID}-variation-1`;
const TOKEN = 'csrf-token-for-test';
const tables: Record<string, any[]> = {};

jest.mock('../db/supabaseRest', () => ({
  selectOne: jest.fn(async (table: string, filters: Record<string, unknown>) =>
    (tables[table] || []).find((row) => Object.entries(filters).every(([key, value]) => row[key] === value)) || null),
  selectRows: jest.fn(async (table: string, options: any = {}) =>
    (tables[table] || []).filter((row) => Object.entries(options.filters || {}).every(([key, value]) => row[key] === value))),
  insertRow: jest.fn(async (table: string, row: any) => {
    const created = { ...row, id: 'cart-1', _id: 'cart-1', ...(table === 'carts' ? { version: 0 } : {}) };
    (tables[table] ||= []).push(created);
    return created;
  }),
  updateRows: jest.fn(async (table: string, filters: Record<string, unknown>, changes: any) => {
    const row = (tables[table] || []).find((entry) => Object.entries(filters).every(([key, value]) => entry[key] === value));
    if (!row) return [];
    Object.assign(row, changes);
    if (table === 'carts') row.version += 1;
    return [row];
  }),
  deleteRows: jest.fn(async () => 0),
  callRpc: jest.fn(async (_name: string, args: any) => ({
    id: 'order-1', user_id: args.p_user_id, items: args.p_items,
    shipping_address: args.p_shipping_address, total: 10.5, shipping_cost: 5,
    order_number: 1, was_replayed: true,
  })),
  toApiRow: (row: Record<string, unknown>) => Object.fromEntries([
    ...Object.entries(row).map(([key, value]) => [key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), value]),
    ['_id', row.id],
  ]),
}));

jest.mock('../middleware/RateLimitMiddleware', () => ({
  rateLimiters: {
    api: (_req: any, _res: any, next: () => void) => next(),
    sensitiveOperation: (_req: any, _res: any, next: () => void) => next(),
  },
}));

jest.mock('../utils/invoiceService', () => ({
  generateAndSaveInvoicePDF: jest.fn(), generateInvoiceNumber: jest.fn(), streamInvoicePDF: jest.fn(),
}));
jest.mock('../utils/emailService', () => ({ sendOrderConfirmationEmail: jest.fn(), sendOrderStatusEmail: jest.fn() }));
jest.mock('../utils/smsService', () => ({ smsService: { sendOrderConfirmationSMS: jest.fn(), sendOrderStatusSMS: jest.fn() } }));

import cartRoutes from '../routes/CartRoutes';
import orderRoutes from '../routes/OrderRoutes';
import couponRoutes from '../routes/CouponRoutes';
import { csrfProtection } from '../middleware/CsrfMiddleware';
import { callRpc, updateRows } from '../db/supabaseRest';
import { validateCreateOrder } from '../validations/OrderValidation';
import { smsService } from '../utils/smsService';
import { generateAndSaveInvoicePDF, generateInvoiceNumber, streamInvoicePDF } from '../utils/invoiceService';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api', csrfProtection);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/coupons', couponRoutes);

const cookies = (userId = USER_ID) => [
  `jwt=${jwt.sign({ userId }, process.env.JWT_SECRET!)}`,
  `csrf-token=${TOKEN}`,
];

const payload = {
  items: [{ product: PRODUCT_ID, variationId: VARIATION_ID, quantity: 2, name: 'Nom non fiable', price: 0.01, image: '' }],
  shippingAddress: {
    address: '12 rue du Marché', city: 'Tunis', postalCode: '1000', country: 'Tunisie',
    firstName: 'Amina', lastName: 'Test', email: 'amina@example.test', phone: '20123456',
  },
  idempotencyKey: '4bb69039-9ef3-495b-aada-06fbb8295ae2',
};

beforeEach(() => {
  process.env.JWT_SECRET = 'test-secret-checkout';
  process.env.NODE_ENV = 'test';
  jest.clearAllMocks();
  tables.app_users = [
    { id: USER_ID, _id: USER_ID, isActive: true, role: 'customer', email: 'client@example.test' },
    { id: ADMIN_ID, _id: ADMIN_ID, isActive: true, role: 'admin', email: 'admin@example.test' },
  ];
  tables.products = [{
    id: PRODUCT_ID, _id: PRODUCT_ID, name: 'Produit', price: 5.5, countInStock: 20,
    isDemo: false, images: [], variations: [{ _id: VARIATION_ID, weight: 'Grand', price: 7, countInStock: 4 }],
  }];
  tables.carts = [{ id: 'cart-1', _id: 'cart-1', userId: USER_ID, items: [], version: 0 }];
  tables.orders = [];
  tables.coupons = [
    { code: 'DEMO', isActive: true, isDemo: true, discountType: 'fixed', discountValue: 2, minOrderValue: 0, maxUses: null },
    { code: 'REAL', isActive: true, isDemo: false, discountType: 'fixed', discountValue: 2, minOrderValue: 0, maxUses: null },
  ];
});

describe('validation et création de commande', () => {
  it('accepte UUID, variante textuelle, image vide et ancienne adresse', () => {
    const result = validateCreateOrder(payload);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.shippingAddress).toMatchObject({ street: '12 rue du Marché', phone: '20123456' });
  });

  it('refuse les quantités et codes postaux invalides', () => {
    expect(validateCreateOrder({ ...payload, items: [{ product: PRODUCT_ID, quantity: 0 }] }).success).toBe(false);
    expect(validateCreateOrder({ ...payload, shippingAddress: { ...payload.shippingAddress, postalCode: '12' } }).success).toBe(false);
  });

  it('crée avec une session et délègue prix, livraison et stock à la RPC', async () => {
    const response = await request(app).post('/api/orders').set('Cookie', cookies()).set('x-csrf-token', TOKEN).send(payload);
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ _id: 'order-1', orderNumber: 1, total: 10.5, shippingCost: 5 });
    expect(callRpc).toHaveBeenCalledWith('create_order', expect.objectContaining({
      p_items: [{ product: PRODUCT_ID, variationId: VARIATION_ID, quantity: 2 }],
      p_shipping_address: expect.objectContaining({ street: '12 rue du Marché', phone: '20123456' }),
      p_idempotency_key: payload.idempotencyKey,
    }));
  });

  it('transmet le numéro public et garde l’UUID technique pour la notification', async () => {
    (callRpc as jest.MockedFunction<typeof callRpc>).mockResolvedValueOnce({
      id: 'order-notification-uuid', user_id: USER_ID, order_number: 5,
      customer_phone: '20123456', items: [], shipping_address: payload.shippingAddress,
      total: 10.5, was_replayed: false,
    });
    const response = await request(app).post('/api/orders').set('Cookie', cookies()).set('x-csrf-token', TOKEN).send(payload);
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ _id: 'order-notification-uuid', orderNumber: 5 });
    expect(smsService.sendOrderConfirmationSMS).toHaveBeenCalledWith('20123456', 'order-notification-uuid', 5);
  });

  it('enregistre une nouvelle commande sans créer ni numéroter de facture', async () => {
    (callRpc as jest.MockedFunction<typeof callRpc>).mockResolvedValueOnce({
      id: 'new-order-uuid', user_id: USER_ID, order_number: 9,
      items: [], shipping_address: payload.shippingAddress, total: 10.5, was_replayed: false,
    });
    const response = await request(app).post('/api/orders').set('Cookie', cookies()).set('x-csrf-token', TOKEN).send(payload);
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ _id: 'new-order-uuid', orderNumber: 9 });
    expect(response.body.data.invoiceNumber).toBeUndefined();
    expect(generateInvoiceNumber).not.toHaveBeenCalled();
    expect(generateAndSaveInvoicePDF).not.toHaveBeenCalled();
    expect(updateRows).not.toHaveBeenCalledWith('orders', expect.anything(), expect.objectContaining({ invoiceNumber: expect.anything() }));
  });

  it('signale une tentative incohérente sans créer de nouvelle commande', async () => {
    (callRpc as jest.MockedFunction<typeof callRpc>).mockRejectedValueOnce(new Error('ORDER_IDEMPOTENCY_CONFLICT'));
    const response = await request(app).post('/api/orders').set('Cookie', cookies()).set('x-csrf-token', TOKEN).send(payload);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('ORDER_IDEMPOTENCY_CONFLICT');
  });
});

describe('panier et sécurité de session', () => {
  it('refuse panier et création sans session, et la liste admin à un client', async () => {
    expect((await request(app).get('/api/cart')).status).toBe(401);
    expect((await request(app).post('/api/orders').send(payload)).status).toBe(401);
    expect((await request(app).get('/api/orders').set('Cookie', cookies())).status).toBe(403);
  });

  it('conserve les liens par UUID et l’isolation des commandes entre comptes', async () => {
    const otherId = '5fbbe38e-6b1b-4da1-94b5-66daa82fd972';
    tables.app_users.push({ id: otherId, _id: otherId, isActive: true, role: 'customer' });
    tables.orders = [
      { id: 'uuid-one', _id: 'uuid-one', userId: USER_ID, orderNumber: 1, isDemo: false, status: 'pending' },
      { id: 'uuid-two', _id: 'uuid-two', userId: otherId, orderNumber: 2, isDemo: false, status: 'pending' },
      { id: 'uuid-demo', _id: 'uuid-demo', userId: USER_ID, orderNumber: null, isDemo: true, status: 'pending' },
    ];
    const mine = await request(app).get('/api/orders/myorders').set('Cookie', cookies());
    expect(mine.body.data.map((row: any) => row.orderNumber)).toEqual([1]);
    const detail = await request(app).get('/api/orders/uuid-one').set('Cookie', cookies());
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({ id: 'uuid-one', orderNumber: 1 });
    expect((await request(app).get('/api/orders/uuid-two').set('Cookie', cookies())).status).toBe(403);
    expect((await request(app).get('/api/orders/uuid-demo').set('Cookie', cookies())).status).toBe(404);
    expect((await request(app).get('/api/orders/1').set('Cookie', cookies())).status).toBe(404);
  });

  it('préserve l’accès autorisé aux anciennes factures sans en créer de nouvelles', async () => {
    const otherId = '5fbbe38e-6b1b-4da1-94b5-66daa82fd972';
    tables.app_users.push({ id: otherId, _id: otherId, isActive: true, role: 'customer' });
    tables.orders = [
      { id: 'old-order', _id: 'old-order', userId: USER_ID, isDemo: false, invoiceNumber: 'INV-OLD' },
      { id: 'new-order', _id: 'new-order', userId: USER_ID, isDemo: false },
    ];
    expect((await request(app).get('/api/orders/old-order/invoice').set('Cookie', cookies(otherId))).status).toBe(403);
    expect(streamInvoicePDF).not.toHaveBeenCalled();
    const missing = await request(app).get('/api/orders/new-order/invoice').set('Cookie', cookies());
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe('NO_INVOICE');
    expect(missing.body.message).toMatch(/suspendue/i);
    (streamInvoicePDF as jest.MockedFunction<typeof streamInvoicePDF>).mockReturnValueOnce(Readable.from([Buffer.from('%PDF-1.4\nancien test')]));
    const old = await request(app).get('/api/orders/old-order/invoice').set('Cookie', cookies());
    expect(old.status).toBe(200);
    expect(old.headers['content-type']).toMatch(/application\/pdf/);
    expect(streamInvoicePDF).toHaveBeenCalledWith('INV-OLD');
    (streamInvoicePDF as jest.MockedFunction<typeof streamInvoicePDF>).mockReturnValueOnce(Readable.from([Buffer.from('%PDF-1.4\nancien test')]));
    expect((await request(app).get('/api/orders/old-order/invoice').set('Cookie', cookies(ADMIN_ID))).status).toBe(200);
    (streamInvoicePDF as jest.MockedFunction<typeof streamInvoicePDF>).mockReturnValueOnce(null);
    const unavailable = await request(app).get('/api/orders/old-order/invoice').set('Cookie', cookies());
    expect(unavailable.status).toBe(404);
    expect(unavailable.body.code).toBe('INVOICE_FILE_NOT_FOUND');
    expect(tables.orders[0].invoiceNumber).toBe('INV-OLD');
    expect(updateRows).not.toHaveBeenCalled();
  });

  it('charge le panier avec une session valide', async () => {
    const response = await request(app).get('/api/cart').set('Cookie', cookies());
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([]);
  });

  it('exige un format, additionne les ajouts et modifie seulement la variante choisie', async () => {
    const send = (body: object) => request(app).post('/api/cart').set('Cookie', cookies()).set('x-csrf-token', TOKEN).send(body);
    expect((await send({ productId: PRODUCT_ID, quantity: 1 })).status).toBe(400);
    expect((await send({ productId: PRODUCT_ID, variationId: 'inconnu', quantity: 1 })).status).toBe(400);
    expect((await send({ productId: PRODUCT_ID, variationId: VARIATION_ID, quantity: 2, increment: true })).status).toBe(200);
    const second = await send({ productId: PRODUCT_ID, variationId: VARIATION_ID, quantity: 1, increment: true });
    expect(second.body.items[0].quantity).toBe(3);
    expect((await send({ productId: PRODUCT_ID, variationId: VARIATION_ID, quantity: 2, increment: true })).status).toBe(400);
    const removed = await send({ productId: PRODUCT_ID, variationId: VARIATION_ID, quantity: 0 });
    expect(removed.body.items).toEqual([]);
  });

  it('réessaie un ajout concurrent sans écraser la modification déjà enregistrée', async () => {
    (updateRows as jest.MockedFunction<typeof updateRows>).mockImplementationOnce(async () => {
      tables.carts[0].items = [{ product: PRODUCT_ID, variationId: VARIATION_ID, quantity: 1 }];
      tables.carts[0].version = 1;
      return [];
    });
    const response = await request(app).post('/api/cart').set('Cookie', cookies()).set('x-csrf-token', TOKEN)
      .send({ productId: PRODUCT_ID, variationId: VARIATION_ID, quantity: 1, increment: true });
    expect(response.status).toBe(200);
    expect(response.body.items[0].quantity).toBe(2);
    expect(tables.carts[0].version).toBe(2);
    expect(updateRows).toHaveBeenCalledTimes(2);
  });

  it('masque les produits indisponibles sans réécrire le panier sur un GET', async () => {
    tables.carts[0].items = [{ product: 'supprime', quantity: 1 }];
    const response = await request(app).get('/api/cart').set('Cookie', cookies());
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([]);
    expect(tables.carts[0].items).toHaveLength(1);
    expect(updateRows).not.toHaveBeenCalled();
  });

  it('ne permet pas d’appliquer un coupon de démonstration à une vraie commande', async () => {
    expect((await request(app).post('/api/coupons/validate').send({ code: 'DEMO', orderValue: 10 })).status).toBe(404);
    const real = await request(app).post('/api/coupons/validate').send({ code: ' real ', orderValue: 10 });
    expect(real.status).toBe(200);
    expect(real.body.discountAmount).toBe(2);
  });

  it('ne marque pas une commande annulée si la restitution de stock est indisponible', async () => {
    tables.orders = [{ id: 'real-1', _id: 'real-1', isDemo: false, status: 'confirmed', userId: USER_ID }];
    (callRpc as jest.MockedFunction<typeof callRpc>).mockRejectedValueOnce(Object.assign(new Error('cancel_order unavailable'), { code: 'PGRST202' }));
    const response = await request(app).put('/api/orders/real-1/status').set('Cookie', cookies(ADMIN_ID)).set('x-csrf-token', TOKEN).send({ status: 'cancelled' });
    expect(response.status).toBe(500);
    expect(response.body.code).toBe('CANCELLATION_UNAVAILABLE');
    expect(tables.orders[0].status).toBe('confirmed');
    expect(updateRows).not.toHaveBeenCalled();
  });

  it('empêche même un administrateur de modifier une commande de démonstration', async () => {
    tables.orders = [{ id: 'demo-1', _id: 'demo-1', isDemo: true, status: 'confirmed', userId: USER_ID }];
    const response = await request(app).put('/api/orders/demo-1/status').set('Cookie', cookies(ADMIN_ID)).set('x-csrf-token', TOKEN).send({ status: 'shipped' });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('DEMO_ORDER');
    expect(updateRows).not.toHaveBeenCalled();
  });
});
