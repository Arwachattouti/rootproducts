import express from 'express';
import request from 'supertest';
import { getHealth } from '../controllers/HealthController';

describe('GET /api/health liveness response', () => {
  it('returns a minimal response and prevents shared caching', async () => {
    const app = express();
    app.get('/api/health', getHealth);

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['cache-control']).toBe('no-store');
  });
});
