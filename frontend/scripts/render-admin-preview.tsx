/** Minimal `localStorage` pour les slices Redux qui lisent l'utilisateur courant. */
const memoryStorage = (() => {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    clear: () => map.clear(),
  };
})();
// @ts-expect-error : seul un aperçu local tourne dans Node.
globalThis.localStorage = memoryStorage;
localStorage.setItem('userInfo', JSON.stringify({ firstName: 'Amine', lastName: 'Ben Salah', role: 'admin' }));

/**
 * Rendu statique d'un écran du back-office, pour vérifier la maquette sans
 * navigateur.
 *
 *   npx esbuild scripts/render-admin-preview.tsx --bundle --platform=node \
 *     --outfile=/tmp/preview.cjs --loader:.css=empty --external:leaflet \
 *     --jsx=automatic && node /tmp/preview.cjs > /tmp/coupons.html
 *
 * Le script monte le composant en mémoire avec des données de démonstration
 * réalistes, sérialise le HTML et injecte la feuille de style compilée par
 * Tailwind. Le résultat s'ouvre dans n'importe quel navigateur : c'est la
 * seule façon de juger la typographie et les espacements ici, faute de
 * navigateur pilotable dans l'environnement.
 *
 * Les données sont **fictives** et ne sortent jamais d'ici : ce fichier ne
 * sert qu'à produire un aperçu local.
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';

import AdminCoupons from '../src/pages/admin/AdminCoupons';
import { apiService } from '../src/state/apiService';
import { store } from '../src/state/store';

/* ── Données de démonstration ─────────────────────────────────────────── */

const demoCoupons = [
  { _id: 'c1', code: 'BIENVENUE10', discountType: 'percentage' as const, discountValue: 10, minOrderValue: 0, maxUses: null, usedCount: 42, isActive: true, expiresAt: null },
  { _id: 'c2', code: 'MLOUKHIA15', discountType: 'percentage' as const, discountValue: 15, minOrderValue: 40, maxUses: 100, usedCount: 87, isActive: true, expiresAt: '2027-03-31T00:00:00.000Z' },
  { _id: 'c3', code: 'PORT-OFFERT', discountType: 'fixed' as const, discountValue: 5, minOrderValue: 25, maxUses: 200, usedCount: 200, isActive: true, expiresAt: null },
  { _id: 'c4', code: 'ATELIER2027', discountType: 'fixed' as const, discountValue: 12, minOrderValue: 60, maxUses: 50, usedCount: 3, isActive: true, expiresAt: '2027-01-15T00:00:00.000Z' },
  { _id: 'c5', code: 'RAMADAN25', discountType: 'percentage' as const, discountValue: 20, minOrderValue: 80, maxUses: 300, usedCount: 141, isActive: false, expiresAt: '2026-04-10T00:00:00.000Z' },
  { _id: 'c6', code: 'FIDELITE', discountType: 'percentage' as const, discountValue: 8, minOrderValue: 0, maxUses: null, usedCount: 19, isActive: true, expiresAt: '2027-06-30T00:00:00.000Z' },
];

/* On utilise le vrai store et la vraie slice : seules les données sont
   injectées, via `upsertQueryData` (aucune requête réseau). */

/* ── Rendu ────────────────────────────────────────────────────────────── */

const main = async () => {
  // Le pré-remplissage est asynchrone : on attend qu'il soit appliqué avant
  // de rendre, sinon le premier rendu tombe sur l'état de chargement.
  await store.dispatch(
    apiService.util.upsertQueryData('getCoupons', undefined, demoCoupons as never),
  );

  const html = renderToStaticMarkup(
    React.createElement(
      Provider,
      { store },
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/admin/coupons'] },
        React.createElement(AdminCoupons),
      ),
    ),
  );

  process.stdout.write(html);
};

void main();
