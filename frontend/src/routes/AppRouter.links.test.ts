/**
 * Tous les liens internes du site doivent mener quelque part.
 *
 * Le pied de page (présent sur toutes les pages) pointait vers `/faq` et
 * `/livraison-retours`, deux routes qui n'existaient pas : chaque visiteur
 * pouvait cliquer sur un lien qui affichait la page 404. Ce test relit les
 * liens écrits dans le code et les compare aux routes réellement déclarées.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SRC = resolve(__dirname, '..');

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.tsx?$/.test(full) && !/\.test\.tsx?$/.test(full) ? [full] : [];
  });

/**
 * Routes déclarées par le routeur (`<Route path="..." />`).
 * Les routes du back-office sont imbriquées sous `/admin` avec des chemins
 * relatifs (`path="orders"`) : on les résout en chemins absolus.
 */
const declaredRoutes = (): Set<string> => {
  const router = readFileSync(join(SRC, 'routes/AppRouter.tsx'), 'utf8');
  const routes = new Set<string>();
  for (const match of router.matchAll(/path="([^"]+)"/g)) {
    const path = match[1];
    if (path.startsWith('/')) routes.add(path);
    else routes.add(`/admin/${path}`);
  }
  // Le layout admin est monté sur `/admin` avec un index.
  routes.add('/admin');
  return routes;
};

/** Liens internes : `<Link to="/x">`, `navigate('/x')`, `{ path: '/x' }`. */
const internalLinks = (): { file: string; path: string }[] => {
  const links: { file: string; path: string }[] = [];
  for (const file of walk(SRC)) {
    const source = readFileSync(file, 'utf8');
    const patterns = [
      /<Link[^>]*\sto="(\/[^"#?]*)"/g,
      /navigate\(\s*'(\/[^'#?]*)'/g,
      /path:\s*'(\/[^'#?]*)'/g,
      /\bhref="(\/[^"#?]*)"/g,
    ];
    for (const pattern of patterns) {
      for (const match of source.matchAll(pattern)) {
        if (match[1].startsWith('/api/') || match[1] === '/') continue;
        links.push({ file: file.replace(`${SRC}/`, ''), path: match[1] });
      }
    }
  }
  return links;
};

/** Une route déclarée correspond-elle au lien (paramètres `:id` inclus) ? */
const isRoutable = (path: string, routes: Set<string>): boolean => {
  if (routes.has(path)) return true;
  const segments = path.split('/').filter(Boolean);
  for (const route of routes) {
    const routeSegments = route.split('/').filter(Boolean);
    if (routeSegments.length !== segments.length) continue;
    const matches = routeSegments.every((segment, index) =>
      segment.startsWith(':') || segment === '*' ? true : segment === segments[index]
    );
    if (matches) return true;
  }
  return false;
};

describe('Liens internes du site', () => {
  const routes = declaredRoutes();
  const links = internalLinks();

  it('déclare bien les pages légales et d’information', () => {
    for (const path of [
      '/faq',
      '/livraison-retours',
      '/mentions-legales',
      '/conditions-generales-de-vente',
      '/privacy',
      '/privacy/preferences',
    ]) {
      expect(routes.has(path), `route manquante : ${path}`).toBe(true);
    }
  });

  it('ne contient aucun lien interne mort', () => {
    const dead = links.filter((link) => !isRoutable(link.path, routes));
    expect(
      dead.map((link) => `${link.file} → ${link.path}`),
      'liens sans route correspondante'
    ).toEqual([]);
  });

  it('n’affiche jamais le marqueur interne « [À COMPLÉTER] » dans une page publique', () => {
    const offenders = walk(SRC)
      .filter((file) => !file.includes('/admin/') && !file.includes('config/company.ts'))
      .filter((file) => {
        const source = readFileSync(file, 'utf8');
        // Les commentaires et les garde-fous de développement sont exclus :
        // on ne cherche que le texte affiché tel quel par un visiteur.
        return /\{'?\[À COMPLÉTER\]/.test(source) || />\s*\[À COMPLÉTER\]/.test(source);
      });
    expect(offenders.map((file) => file.replace(`${SRC}/`, ''))).toEqual([]);
  });
});
