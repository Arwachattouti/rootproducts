import { afterEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

jest.mock('../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
  setupLogging: jest.fn(),
}));

import { errorHandler } from '../middleware/ErrorMiddleware';
import { requestLogging } from '../middleware/RequestLoggingMiddleware';
import { getSafeSupabaseHost, selectRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';

const oldEnv = {
  url: process.env.SUPABASE_URL,
  secret: process.env.SUPABASE_SECRET_KEY,
  serviceRole: process.env.SUPABASE_SERVICE_ROLE_KEY,
};
const oldFetch = global.fetch;

const restoreEnv = (name: string, value: string | undefined) => {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
};

afterEach(() => {
  restoreEnv('SUPABASE_URL', oldEnv.url);
  restoreEnv('SUPABASE_SECRET_KEY', oldEnv.secret);
  restoreEnv('SUPABASE_SERVICE_ROLE_KEY', oldEnv.serviceRole);
  global.fetch = oldFetch;
  jest.clearAllMocks();
});

describe('API request diagnostics', () => {
  it('returns a request id and logs exactly which Supabase environment variables are missing', async () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const app = express();
    app.use(requestLogging);
    app.get('/api/products', async (_req, res, next) => {
      try {
        await selectRows('products');
        res.json({ data: [] });
      } catch (error) {
        next(error);
      }
    });
    app.use(errorHandler);

    const response = await request(app).get('/api/products?search=private-value');
    const requestId = response.headers['x-request-id'];

    expect(response.status).toBe(503);
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(response.body).toMatchObject({
      code: 'SUPABASE_CONFIG_MISSING',
      requestId,
    });
    expect(logger.error).toHaveBeenCalledWith(
      'Supabase configuration missing',
      expect.objectContaining({
        requestId,
        missing: expect.arrayContaining([
          'SUPABASE_URL',
          'SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY',
        ]),
        hasSupabaseUrl: false,
        hasSupabaseSecretKey: false,
        hasSupabaseServiceRoleKey: false,
      }),
    );
    expect(logger.info).toHaveBeenCalledWith(
      'API request completed',
      expect.objectContaining({ requestId, path: '/api/products', statusCode: 503 }),
    );
  });

  it('rejects a key-shaped Supabase URL without sending or logging its value', async () => {
    const keyShapedLabel = 'header.payload.signature';
    process.env.SUPABASE_URL = `https://${keyShapedLabel}.supabase.co`;
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key-never-logged';
    global.fetch = jest.fn() as unknown as typeof fetch;

    await expect(selectRows('products')).rejects.toMatchObject({
      status: 503,
      code: 'SUPABASE_URL_INVALID',
    });

    expect(getSafeSupabaseHost(process.env.SUPABASE_URL)).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(JSON.stringify((logger.error as any).mock.calls)).not.toContain(keyShapedLabel);
  });

  it('retries transient network failures for safe catalog reads, then returns the rows', async () => {
    process.env.SUPABASE_URL = 'https://abcdefghijklmnopqrst.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key-never-logged';
    let attempts = 0;
    global.fetch = jest.fn(async () => {
      attempts += 1;
      if (attempts === 1) throw new TypeError('fetch failed');
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify([{ id: 'product-1', name: 'Huile' }]),
      } as Response;
    }) as unknown as typeof fetch;

    const rows = await selectRows('products', {
      filters: { isDemo: false },
      order: 'created_at.desc',
      limit: 1000,
    });

    expect(attempts).toBe(2);
    expect(rows).toEqual([expect.objectContaining({ _id: 'product-1', name: 'Huile' })]);
    expect(logger.warn).toHaveBeenCalledWith(
      'Supabase network request failed; retrying safe read',
      expect.objectContaining({ resource: 'products', method: 'GET', attempt: 1, maxAttempts: 3 }),
    );
  });

  it('logs the PostgREST status, code, hint and request id when the database rejects a query', async () => {
    process.env.SUPABASE_URL = 'https://abcdefghijklmnopqrst.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key-never-logged';
    global.fetch = jest.fn(async () => ({
      ok: false,
      status: 400,
      text: async () => JSON.stringify({
        code: '42703',
        message: 'column products.is_demo does not exist',
        hint: 'Check the deployed schema migration.',
      }),
    } as Response));

    const app = express();
    app.use(requestLogging);
    app.get('/api/products', async (_req, res, next) => {
      try {
        await selectRows('products');
        res.json({ data: [] });
      } catch (error) {
        next(error);
      }
    });
    app.use(errorHandler);

    const response = await request(app).get('/api/products');
    const requestId = response.headers['x-request-id'];

    expect(response.status).toBe(400);
    expect(response.body.requestId).toBe(requestId);
    expect(logger.error).toHaveBeenCalledWith(
      'Supabase PostgREST request failed',
      expect.objectContaining({
        requestId,
        resource: 'products',
        method: 'GET',
        upstreamStatus: 400,
        supabaseCode: '42703',
        supabaseMessage: 'column products.is_demo does not exist',
        supabaseHint: 'Check the deployed schema migration.',
      }),
    );
    expect(logger.info).toHaveBeenCalledWith(
      'API request completed',
      expect.objectContaining({ requestId, path: '/api/products', statusCode: 400 }),
    );
  });
});
