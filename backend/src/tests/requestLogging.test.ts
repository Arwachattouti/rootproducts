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
import { selectRows } from '../db/supabaseRest';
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

  it('encodes a batched PostgREST in-filter without losing its quoted IDs', async () => {
    process.env.SUPABASE_URL = 'https://example-project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key-never-logged';
    let requestedUrl = '';
    global.fetch = jest.fn(async (url) => {
      requestedUrl = String(url);
      return { ok: true, text: async () => '[]' } as Response;
    }) as typeof fetch;
    await selectRows('orders', {
      filters: { id: { operator: 'in', value: '("order-1","order-2")' } },
      select: 'id,order_number',
      limit: 2,
    });
    const params = new URL(requestedUrl).searchParams;
    expect(params.get('id')).toBe('in.("order-1","order-2")');
    expect(params.get('select')).toBe('id,order_number');
    expect(params.get('limit')).toBe('2');
  });

  it('logs the PostgREST status, code, hint and request id when the database rejects a query', async () => {
    process.env.SUPABASE_URL = 'https://example-project.supabase.co';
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
