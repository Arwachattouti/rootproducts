/**
 * Contrat endpoints : tout ce que le back-office appelle existe réellement.
 *
 * Un écran admin qui appelle une route non montée n'affiche pas d'erreur
 * visible : il reste vide, ou propose un bouton qui ne fait rien. Ces tests
 * comparent les routes utilisées par le frontend (Redux Toolkit `query:` et
 * `fetch('/api/...')`) aux routeurs réellement montés dans `server.ts`.
 */

import { describe, it, expect } from '@jest/globals';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');
const read = (path: string) => readFileSync(resolve(ROOT, path), 'utf8');

const FRONTEND = resolve(ROOT, '../frontend/src');

/** Routes montées dans server.ts : '/api/orders' -> 'orders'. */
const mountedPrefixes = (): string[] => {
  const server = read('src/server.ts');
  return [...server.matchAll(/app\.use\('\/api\/([\w-]+)'/g)].map((match) => match[1]);
};

/** Chemins complets utilisés dans les routes d'un routeur Express. */
const routerPaths = (): string[] => {
  const dir = resolve(ROOT, 'src/routes');
  const paths: string[] = [];
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.ts'))) {
    const code = readFileSync(resolve(dir, file), 'utf8');
    // router.get('/x/:id', ...) — on ne garde que les chemins littéraux.
    for (const match of code.matchAll(/router\.(?:get|post|put|patch|delete)\(\s*\n?\s*'([^']*)'/g)) {
      paths.push(match[1]);
    }
  }
  return paths;
};

const NORMALISE = (path: string) =>
  path
    .replace(/\$\{[^}]+\}/g, ':param')
    .replace(/\?.*$/, '')
    .replace(/\/+$/, '')
    .replace(/\/:[^/]+/g, '/:param')
    .replace(/:\w+/g, ':param');

/**
 * Appels du back-office uniquement : ce sont les écrans qui doivent être
 * irréprochables (le site public a ses propres garde-fous).
 */
const adminCalls = (): { file: string; call: string }[] => {
  const pagesDir = resolve(FRONTEND, 'pages/admin');
  const calls: { file: string; call: string }[] = [];

  const files = readdirSync(pagesDir)
    .filter((name) => name.endsWith('.tsx'))
    .map((name) => resolve(pagesDir, name));
  files.push(resolve(FRONTEND, 'state/apiService.ts'));

  for (const file of files) {
    const code = readFileSync(file, 'utf8');
    const label = file.split('/').slice(-1)[0];

    // `fetch('/api/orders?page=1')` -> 'orders' (on retire la query string).
    for (const match of code.matchAll(/fetch\(\s*[`'"]\/api\/([^`'"$]*)/g)) {
      calls.push({ file: label, call: match[1].split('?')[0] });
    }
    // RTK Query : query: () => 'orders/stats?range=…' ou url: 'orders/…'
    for (const match of code.matchAll(/(?:query|url):\s*(?:\([^)]*\)\s*=>\s*)?[`'"](\w[\w/-]*)[`'"]/g)) {
      calls.push({ file: label, call: match[1] });
    }
  }
  return calls;
};

describe('back-office : chaque endpoint appelé est monté', () => {
  const prefixes = mountedPrefixes();
  const paths = routerPaths();

  it('le serveur monte bien les routeurs principaux', () => {
    expect(prefixes).toEqual(expect.arrayContaining(['orders', 'products', 'returns', 'coupons', 'producers']));
  });

  it('liste des appels du back-office non vide (le test couvre vraiment quelque chose)', () => {
    expect(adminCalls().length).toBeGreaterThan(20);
  });

  it.each(adminCalls())('$file → /api/$call', ({ call }) => {
    // `/api/csrf-token` est monté à la racine : pas de sous-routeur.
    if (call === 'csrf-token') return;

    const [prefix, ...rest] = call.split('/');
    if (!prefixes.includes(prefix)) throw new Error(`routeur /api/${prefix} non monté`);
    if (rest.length === 0) return;

    const wanted = NORMALISE(rest.join('/'));
    const available = paths.map(NORMALISE);
    const known = available.some(
      (path) => path === wanted || path === `/${wanted}` || path.startsWith(`/${wanted.split('/')[0]}`),
    );
    if (!known) throw new Error(`aucune route /api/${prefix}/${wanted} dans les routeurs`);
  });
});

describe('back-office : plus aucune route /api/admin/* fantôme', () => {
  it('les contrôleurs sont montés sous leur vrai préfixe', () => {
    const pagesDir = resolve(FRONTEND, 'pages/admin');
    for (const name of readdirSync(pagesDir).filter((file) => file.endsWith('.tsx'))) {
      const code = readFileSync(resolve(pagesDir, name), 'utf8');
      if (/\/api\/admin\//.test(code)) throw new Error(`${name} appelle /api/admin/*`);
    }
  });
});
