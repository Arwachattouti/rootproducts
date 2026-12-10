import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Garde-fou éditorial : le site ne doit jamais afficher d'avis client
 * inventé. Les notes produits sont à 0 et aucun témoignage n'est publié
 * tant qu'il ne correspond pas à une commande réelle.
 */

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

const PAGES_SUSCEPTIBLES = [
  'src/pages/utilisateur/Home.tsx',
  'src/pages/utilisateur/About.tsx',
  'src/pages/utilisateur/Products.tsx',
  'src/pages/utilisateur/ProductDetail.tsx',
];

describe('aucun faux avis client sur le site public', () => {
  it.each(PAGES_SUSCEPTIBLES)('%s ne contient pas de témoignage inventé', (page) => {
    const source = read(page);
    expect(source).not.toMatch(/Ce que disent nos clients/i);
    expect(source).not.toMatch(/Fatima Z\.|Youssef B\.|Leila H\./);
    // Les dates relatives inventées (« Il y a 2 jours ») sont un signe d'avis fabriqué.
    expect(source).not.toMatch(/date:\s*['"]Il y a \d/i);
  });

  it('l’accueil explique l’absence d’avis plutôt que de les fabriquer', () => {
    const home = read('src/pages/utilisateur/Home.tsx');
    expect(home).toMatch(/Nous ne publions pas d'avis/i);
  });

  it('les étoiles de notation ne sont plus affichées en dur sur l’accueil', () => {
    const home = read('src/pages/utilisateur/Home.tsx');
    expect(home).not.toMatch(/stars:\s*[1-5]/);
  });
});
