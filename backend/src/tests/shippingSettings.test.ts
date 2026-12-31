import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

let settings: Record<string, unknown> | null = null;
let databaseUnavailable = false;
const users: Record<string, Record<string, unknown>> = {
  admin: { id: 'admin', _id: 'admin', role: 'admin', isActive: true },
  client: { id: 'client', _id: 'client', role: 'customer', isActive: true },
};

jest.mock('../db/supabaseRest', () => ({
  selectOne: jest.fn(async (table: string, filters: Record<string, unknown>) => {
    if (table === 'app_users') return users[String(filters.id)] || null;
    if (databaseUnavailable) throw new Error('private database detail');
    return settings;
  }),
  insertRow: jest.fn(async (_table: string, row: Record<string, unknown>) => { settings = { ...row }; return settings; }),
  updateRows: jest.fn(async (_table: string, _filters: unknown, changes: Record<string, unknown>) => {
    if (!settings) return [];
    settings = { ...settings, ...changes };
    return [settings];
  }),
}));
import settingsRoutes from '../routes/SettingsRoutes';
import { insertRow, updateRows } from '../db/supabaseRest';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/settings', settingsRoutes);
const cookies = (userId: string) => [`jwt=${jwt.sign({ userId }, process.env.JWT_SECRET!)}`];

beforeEach(() => {
  jest.clearAllMocks();
  process.env.JWT_SECRET = 'secret-pour-tests-locaux';
  settings = null;
  databaseUnavailable = false;
});

describe('tarifs de livraison explicites', () => {
  it('ne crée pas de réglages lors d’un GET et ne prétend pas disposer de tarifs absents', async () => {
    const publicResponse = await request(app).get('/api/settings/shipping');
    expect(publicResponse.status).toBe(503);
    expect(publicResponse.body.code).toBe('SHIPPING_SETTINGS_UNAVAILABLE');
    expect(publicResponse.body.standardShippingCost).toBeUndefined();
    expect(publicResponse.headers['cache-control']).toBe('no-store');
    const adminResponse = await request(app).get('/api/settings').set('Cookie', cookies('admin'));
    expect(adminResponse.status).toBe(404);
    expect(adminResponse.body.code).toBe('SETTINGS_NOT_CONFIGURED');
    expect(insertRow).not.toHaveBeenCalled();
  });

  it('expose les montants enregistrés, y compris zéro, et n’invente pas l’express manquant', async () => {
    settings = { id: 'default', standardShippingCost: '5.000', freeShippingThreshold: '25.000', expressShippingCost: '10.000' };
    expect((await request(app).get('/api/settings/shipping')).body).toEqual({ standardShippingCost: 5, freeShippingThreshold: 25, expressShippingCost: 10 });
    settings = { id: 'default', standardShippingCost: 0, freeShippingThreshold: 0, expressShippingCost: null };
    const response = await request(app).get('/api/settings/shipping');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ standardShippingCost: 0, freeShippingThreshold: 0, expressShippingCost: null });
  });

  it('accepte un montant décimal valide malgré la représentation binaire des grands nombres', async () => {
    settings = { id: 'default', standardShippingCost: 67834080.077, freeShippingThreshold: 999999999.999, expressShippingCost: null };
    const response = await request(app).get('/api/settings/shipping');
    expect(response.status).toBe(200);
    expect(response.body.standardShippingCost).toBe(67834080.077);
    const updated = await request(app).put('/api/settings').set('Cookie', cookies('admin')).send({ standardShippingCost: 67834080.077 });
    expect(updated.status).toBe(200);
    expect(updated.body.standardShippingCost).toBe(67834080.077);
  });

  it.each([null, undefined, '', ' ', 'NaN', 'Infinity', '-1', -1, -0.001, NaN, Infinity, '1.2345', 1.2345])(
    'refuse le tarif standard invalide %s sans repli', async (badValue) => {
      settings = { id: 'default', standardShippingCost: badValue, freeShippingThreshold: 25, expressShippingCost: 10 };
      const response = await request(app).get('/api/settings/shipping');
      expect(response.status).toBe(503);
      expect(response.body.standardShippingCost).toBeUndefined();
    },
  );

  it('refuse un seuil invalide et masque les détails techniques en cas de panne', async () => {
    settings = { id: 'default', standardShippingCost: 5, freeShippingThreshold: null, expressShippingCost: 10 };
    expect((await request(app).get('/api/settings/shipping')).status).toBe(503);
    databaseUnavailable = true;
    const response = await request(app).get('/api/settings/shipping');
    expect(response.status).toBe(503);
    expect(JSON.stringify(response.body)).not.toContain('private database detail');
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('ne laisse créer les réglages que par un admin, sans imposer ni inventer l’express', async () => {
    const values = { standardShippingCost: 5, freeShippingThreshold: 25 };
    expect((await request(app).put('/api/settings').send(values)).status).toBe(401);
    expect((await request(app).put('/api/settings').set('Cookie', cookies('client')).send(values)).status).toBe(403);
    expect((await request(app).put('/api/settings').set('Cookie', cookies('admin')).send({ standardShippingCost: 5 })).body.code).toBe('SHIPPING_SETTINGS_REQUIRED');
    expect(insertRow).not.toHaveBeenCalled();
    const created = await request(app).put('/api/settings').set('Cookie', cookies('admin')).send(values);
    expect(created.status).toBe(201);
    const safeFlags = { emailNotifications: false, orderNotifications: false, stockAlerts: false, newsletterEnabled: false, acceptCreditCards: false, acceptPaypal: false, acceptBankTransfer: false };
    expect(created.body).toMatchObject({ ...values, expressShippingCost: null, ...safeFlags });
    expect(insertRow).toHaveBeenCalledWith('store_settings', expect.objectContaining({ ...values, expressShippingCost: null, ...safeFlags }));
    expect((await request(app).get('/api/settings/shipping')).body).toEqual({ ...values, expressShippingCost: null });
  });

  it('conserve les choix explicitement activés lors de la création sans activer les autres', async () => {
    const response = await request(app).put('/api/settings').set('Cookie', cookies('admin')).send({
      standardShippingCost: 5, freeShippingThreshold: 25, emailNotifications: true, acceptPaypal: true,
    });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      emailNotifications: true, acceptPaypal: true, orderNotifications: false, stockAlerts: false,
      newsletterEnabled: false, acceptCreditCards: false, acceptBankTransfer: false,
    });
    expect(insertRow).toHaveBeenCalledWith('store_settings', expect.objectContaining({ emailNotifications: true, acceptPaypal: true }));
  });

  it.each([10, null])('préserve l’express existant %s lors de la mise à jour du standard', async (express) => {
    settings = { id: 'default', standardShippingCost: 5, freeShippingThreshold: 25, expressShippingCost: express };
    const response = await request(app).put('/api/settings').set('Cookie', cookies('admin')).send({ standardShippingCost: 6.125 });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ standardShippingCost: 6.125, expressShippingCost: express });
    expect(updateRows).toHaveBeenCalledWith('store_settings', { id: 'default' }, { standardShippingCost: 6.125 });
  });

  it('refuse les alias SQL qui contourneraient la validation des tarifs', async () => {
    settings = { id: 'default', standardShippingCost: 5, freeShippingThreshold: 25, expressShippingCost: 10 };
    const response = await request(app).put('/api/settings').set('Cookie', cookies('admin'))
      .send({ standardShippingCost: 5, standard_shipping_cost: -1 });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_SHIPPING_SETTINGS');
    expect(updateRows).not.toHaveBeenCalled();
  });

  it.each([-1, 1.2345, null, '', 'NaN'])('refuse une mise à jour invalide %s sans modifier la base', async (value) => {
    settings = { id: 'default', standardShippingCost: 5, freeShippingThreshold: 25, expressShippingCost: 10 };
    const response = await request(app).put('/api/settings').set('Cookie', cookies('admin')).send({ standardShippingCost: value });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_SHIPPING_SETTINGS');
    expect(updateRows).not.toHaveBeenCalled();
    expect(settings.standardShippingCost).toBe(5);
  });
});
