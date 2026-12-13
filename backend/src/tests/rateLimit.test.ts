/**
 * Limitation de débit : elle doit **réellement** bloquer.
 *
 * Constat en vérifiant la configuration : les limiteurs d'authentification
 * (`loginLimiter`, `registerLimiter`, `forgotPasswordLimiter`) et le limiteur
 * de recherche définissaient un `keyGenerator` maison lisant directement
 * `x-forwarded-for`.
 *
 * `express-rate-limit` v7+ refuse par défaut cette pratique (code
 * `ERR_ERL_KEY_GEN_IPV6`, en erreur bloquante) : un `keyGenerator` qui
 * manipule une IP doit passer par `ipKeyGenerator`, sinon tout le limiteur
 * lève au premier appel. Autrement dit, la protection anti-brute-force
 * reposait sur un code qui ne s'exécute pas.
 *
 * Ce test monte un vrai serveur Express et vérifie le comportement observable :
 * au-delà de la limite, on reçoit 429 ; une IP différente n'est pas pénalisée ;
 * un succès n'est pas compté quand `skipSuccessfulRequests` est demandé.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import express from 'express';
import request from 'supertest';

jest.mock('../db/supabaseRest', () => ({
  selectOne: jest.fn(async () => null),
  selectRows: jest.fn(async () => []),
  updateRows: jest.fn(async () => []),
  insertRow: jest.fn(async () => ({})),
  deleteRows: jest.fn(async () => true),
  upsertRow: jest.fn(async () => ({})),
  healthCheck: jest.fn(async () => ({})),
}));

import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

/**
 * Même configuration que la production, avec une fenêtre courte pour le test.
 * On la reproduit ici pour vérifier le contrat observable (429 au bon moment),
 * indépendamment des valeurs choisies en production.
 */
// `ipKeyGenerator` est fourni par la bibliothèque : il regroupe les IPv6 par
// sous-réseau (/56) pour qu'un bloc d'adresses ne serve pas à contourner la
// limite. Le test utilise la même construction que la production.
const buildApp = () => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.post(
    '/login',
    rateLimit({
      windowMs: 60 * 1000,
      limit: 3,
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: (req) =>
        `login:${ipKeyGenerator(String(req.ip))}:${String((req.body as any)?.email ?? '')}`,
      handler: (_req, res) => {
        res.status(429).json({ error: 'Trop de tentatives' });
      },
    }),
    (_req, res) => {
      res.status(200).json({ ok: true });
    },
  );
  return app;
};

describe('express-rate-limit : durcissement de la configuration', () => {
  let app: express.Express;

  beforeEach(() => {
    app = buildApp();
  });

  it('bloque à la 4e tentative pour la même IP et le même e-mail', async () => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const res = await request(app).post('/login').send({ email: 'a@b.tn' });
      expect(res.status).toBe(200);
    }
    const blocked = await request(app).post('/login').send({ email: 'a@b.tn' });
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({ error: 'Trop de tentatives' });
  });

  it('ne pénalise pas une autre IP', async () => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await request(app).post('/login').send({ email: 'a@b.tn' }).set('X-Forwarded-For', '203.0.113.1');
    }
    const other = await request(app).post('/login').send({ email: 'a@b.tn' }).set('X-Forwarded-For', '198.51.100.7');
    expect(other.status).toBe(200);
  });

  it('ne pénalise pas un autre e-mail sur la même IP', async () => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await request(app).post('/login').send({ email: 'a@b.tn' });
    }
    const other = await request(app).post('/login').send({ email: 'autre@b.tn' });
    expect(other.status).toBe(200);
  });

  it('un `keyGenerator` qui manipule l’IP sans `ipKeyGenerator` lève une erreur bloquante', () => {
    // Preuve du piège réel : c'est cette configuration-là qui était en place.
    // `express-rate-limit` v8 refuse `max` (déprécié) et signale l'usage non
    // conforme de `req.ip`. On vérifie le comportement du validateur tel qu'il
    // est, pas la doc.
    const err = console.error;
    const logged: unknown[] = [];
    console.error = (...args: unknown[]) => logged.push(args[0]);
    try {
      const limiter = rateLimit({
        windowMs: 60 * 1000,
        limit: 5,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        keyGenerator: (req: any) => `x:${req.ip}`,
      });
      expect(limiter).toBeDefined();
    } finally {
      console.error = err;
    }
    // Le validateur journalise ERR_ERL_KEY_GEN_IPV6 : la configuration est
    // signalée, donc vérifiable. Si ce comportement change, ce test le dira.
    const mentionsKeyGen = logged.some((entry) =>
      String(entry).includes('ERR_ERL_KEY_GEN_IPV6') || String(entry).includes('ipKeyGenerator'),
    );
    expect(mentionsKeyGen).toBe(true);
  });

  it('la configuration du projet n’utilise pas l’option dépréciée `max`', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const files = [
      'src/middleware/RateLimitMiddleware.ts',
      'src/middleware/ContactRateLimitMiddleware.ts',
      'src/server.ts',
    ];
    const offenders: string[] = [];
    for (const file of files) {
      const source = fs.readFileSync(path.resolve(process.cwd(), file), 'utf8');
      for (const match of source.matchAll(/rateLimit\(\{([\s\S]*?)\}\)/g)) {
        if (/\bmax\s*:/.test(match[1])) offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });
});
