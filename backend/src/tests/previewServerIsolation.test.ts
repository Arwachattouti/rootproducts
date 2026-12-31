import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it, jest } from '@jest/globals';

jest.setTimeout(30000);

/** Lance le vrai serveur Express dans un processus sans secrets, avec des sondes
 * sur les transports externes. Aucun service de base, SMTP ou paiement n'existe. */
const checkServer = (vercelEnv: string, host: string) => {
  const script = `
    const assert = require('node:assert/strict');
    const request = require('supertest');
    let databaseCalls = 0, mailCalls = 0, paymentCalls = 0;
    global.fetch = async () => { databaseCalls++; throw new Error('fetch interdit'); };
    const mailer = require('nodemailer');
    mailer.createTransport = () => { mailCalls++; throw new Error('SMTP interdit'); };
    const axios = require('axios');
    axios.post = async () => { paymentCalls++; throw new Error('paiement interdit'); };
    const app = require('./src/server').default;
    const host = ${JSON.stringify(host)};
    (async () => {
      for (const [method, path] of [
        ['get', '/api/health'], ['get', '/api/products'],
        ['post', '/api/messages'], ['post', '/api/newsletter'],
        ['post', '/api/analytics/visit'], ['post', '/api/orders'],
        ['post', '/api/payments/create'], ['post', '/api/users/forgot-password'],
        ['get', '/uploads/document-fictif.pdf'], ['get', '/sitemap.xml'], ['get', '/robots.txt']
      ]) {
        const result = await request(app)[method](path).set('Host', host).send({ contenu: 'fictif' });
        assert.equal(result.status, 503, path);
        assert.equal(result.body.code, 'ISOLATED_PREVIEW', path);
      }
      await new Promise((done) => setTimeout(done, 20));
      assert.deepEqual({ databaseCalls, mailCalls, paymentCalls }, { databaseCalls: 0, mailCalls: 0, paymentCalls: 0 });
      console.log('ISOLATION_OK');
      process.exit(0);
    })().catch((error) => { console.error(error); process.exit(1); });
  `;
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NODE_ENV: 'production',
    SUPABASE_URL: 'https://database.invalid',
    SUPABASE_SERVICE_ROLE_KEY: 'fictif',
    SMTP_HOST: 'smtp.invalid',
    SMTP_USER: 'fictif',
    SMTP_PASS: 'fictif',
  };
  if (vercelEnv) env.VERCEL_ENV = vercelEnv;
  return execFileSync(process.execPath, ['-r', 'ts-node/register/transpile-only', '-e', script], {
    cwd: resolve(__dirname, '../..'), env, encoding: 'utf8', timeout: 25000,
  });
};

describe('serveur Express en aperçu isolé', () => {
  it('refuse les routes API, SEO et notifications sans contacter de service externe', () => {
    expect(checkServer('preview', 'rootproducts.vercel.app')).toContain('ISOLATION_OK');
  });

  it('reste isolé sur un hôte preview si VERCEL_ENV est absent, sans connexion au démarrage', () => {
    expect(checkServer('', 'rootproducts-git-apercu.vercel.app')).toContain('ISOLATION_OK');
  });
});
