import { afterEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { isIsolatedPreview, previewIsolation } from '../middleware/PreviewIsolation';

const original = { node: process.env.NODE_ENV, vercel: process.env.VERCEL_ENV, isolated: process.env.ISOLATED_PREVIEW };
const restore = (name: string, value: string | undefined) => value === undefined ? delete process.env[name] : (process.env[name] = value);
afterEach(() => {
  restore('NODE_ENV', original.node);
  restore('VERCEL_ENV', original.vercel);
  restore('ISOLATED_PREVIEW', original.isolated);
});

describe('isolation de l’aperçu', () => {
  it('bloque les lectures et écritures avant toute route API en environnement preview', async () => {
    process.env.VERCEL_ENV = 'preview';
    const handler = jest.fn((_req: express.Request, res: express.Response) => res.json({ real: true }));
    const app = express();
    app.use('/api', previewIsolation);
    app.all('/api/messages', handler);
    const read = await request(app).get('/api/messages').set('Host', 'rootproducts.vercel.app');
    const write = await request(app).post('/api/messages').set('Host', 'rootproducts.vercel.app').send({ message: 'fictif' });
    expect(read.status).toBe(503);
    expect(write.status).toBe(503);
    expect(write.body.code).toBe('ISOLATED_PREVIEW');
    expect(write.headers['cache-control']).toBe('no-store');
    expect(handler).not.toHaveBeenCalled();
  });

  it('reste bloqué pour un hôte preview Vercel si la variable système est absente', () => {
    delete process.env.VERCEL_ENV;
    process.env.NODE_ENV = 'production';
    expect(isIsolatedPreview('rootproducts-git-demo-project.vercel.app')).toBe(true);
    expect(isIsolatedPreview('rootproducts.vercel.app')).toBe(false);
  });

  it('permet de bloquer explicitement un environnement local même si Vercel est absent', () => {
    delete process.env.VERCEL_ENV;
    process.env.ISOLATED_PREVIEW = 'true';
    expect(isIsolatedPreview('localhost:5000')).toBe(true);
  });

  it('ne change pas le fonctionnement de la production ni du développement local', () => {
    process.env.VERCEL_ENV = 'production';
    expect(isIsolatedPreview('rootproducts.vercel.app')).toBe(false);
    delete process.env.VERCEL_ENV;
    process.env.NODE_ENV = 'test';
    expect(isIsolatedPreview('localhost:5000')).toBe(false);
  });
});
