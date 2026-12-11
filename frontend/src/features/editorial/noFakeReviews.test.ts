import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Garde-fou éditorial : le site ne doit jamais afficher d'avis client inventé.
 *
 * Depuis le lot 2 (6 décembre 2026), les avis existent — mais uniquement
 * vérifiés : achat livré contrôlé côté serveur, modération avant publication,
 * note et compteur recalculés depuis les seuls avis approuvés. Ce test vérifie
 * donc deux choses : aucun témoignage fabriqué en dur, et aucune note affichée
 * quand un produit n'a aucun avis publié.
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

  it('l’accueil explique la règle de publication plutôt que d’inventer des avis', () => {
    const home = read('src/pages/utilisateur/Home.tsx');
    // La promesse doit rester vraie : avis issus d'une commande livrée + relecture.
    expect(home).toMatch(/commande a été livrée/i);
    expect(home).toMatch(/relu avant publication/i);
    expect(home).not.toMatch(/des milliers de clients|satisfaction garantie/i);
  });

  it('la fiche produit n’affiche des étoiles que s’il existe des avis publiés', () => {
    const detail = read('src/pages/utilisateur/ProductDetail.tsx');
    expect(detail).toMatch(/Number\(product\.reviewCount\) > 0/);
    // Plus de date inventée pour un avis sans date.
    expect(detail).not.toMatch(/'Récemment'/);
    // Le formulaire dépend de l'éligibilité vérifiée par le serveur.
    expect(detail).toMatch(/useGetReviewEligibilityQuery/);
    expect(detail).toMatch(/eligibility\.canReview/);
  });

  it('la carte produit n’affiche pas d’étoile sans avis publié', () => {
    const card = read('src/components/ProductCard.tsx');
    expect(card).toMatch(/Number\(product\.reviewCount\) > 0/);
    expect(card).toMatch(/Aucun avis/);
  });

  it('l’avis déposé est annoncé comme modéré, pas publié immédiatement', () => {
    const detail = read('src/pages/utilisateur/ProductDetail.tsx');
    expect(detail).toMatch(/vérifié par l’équipe/);
    expect(detail).not.toMatch(/avis a été publié avec succès/i);
  });

  it('les étoiles de notation ne sont plus affichées en dur sur l’accueil', () => {
    const home = read('src/pages/utilisateur/Home.tsx');
    expect(home).not.toMatch(/stars:\s*[1-5]/);
  });
});
