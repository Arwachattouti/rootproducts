/**
 * Rendu statique d'un écran du back-office, pour vérifier la maquette sans
 * navigateur.
 *
 *   node scripts/build-admin-preview.mjs "Clients" ../../docs/maquettes/clients.html AdminCustomers
 *
 * Le script monte le composant en mémoire avec des données de démonstration
 * réalistes, sérialise le HTML ; `build-admin-preview.mjs` y ajoute la feuille
 * de style compilée par Tailwind et les polices inlinées. C'est la seule
 * façon de juger la typographie et les espacements ici, faute de navigateur
 * pilotable dans l'environnement.
 *
 * Les données sont **fictives** : ce fichier ne sert qu'à produire un aperçu
 * local, jamais à alimenter l'application.
 */

/* Minimal `localStorage` pour les slices Redux qui lisent l'utilisateur courant. */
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
localStorage.setItem(
  'userInfo',
  JSON.stringify({ firstName: 'Amine', lastName: 'Ben Salah', role: 'admin' }),
);

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';

import AdminCoupons from '../src/pages/admin/AdminCoupons';
import AdminCustomers from '../src/pages/admin/AdminCustomers';
import AdminOrders from '../src/pages/admin/AdminOrders';
import AdminCRM from '../src/pages/admin/AdminCRM';
import AdminBlog from '../src/pages/admin/AdminBlog';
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

const demoUsers = [
  { _id: 'u1', firstName: 'Salma', lastName: 'Trabelsi', email: 'salma.trabelsi@example.tn', role: 'user', isActive: true, createdAt: '2026-02-14T10:00:00.000Z', phone: '+216 22 145 880', ordersCount: 7, totalSpent: 486.5 },
  { _id: 'u2', firstName: 'Karim', lastName: 'Haddad', email: 'karim.haddad@example.tn', role: 'user', isActive: true, createdAt: '2026-03-02T09:30:00.000Z', phone: '+216 55 902 117', ordersCount: 4, totalSpent: 271 },
  { _id: 'u3', firstName: 'Ines', lastName: 'Bouazizi', email: 'ines.bouazizi@example.tn', role: 'user', isActive: false, createdAt: '2025-11-21T15:45:00.000Z', phone: '+216 98 331 004', ordersCount: 1, totalSpent: 62 },
  { _id: 'u4', firstName: 'Mehdi', lastName: 'Gharbi', email: 'mehdi.gharbi@example.tn', role: 'user', isActive: true, createdAt: '2026-01-08T08:15:00.000Z', phone: '+216 27 610 445', ordersCount: 12, totalSpent: 912.25 },
  { _id: 'u5', firstName: 'Nour', lastName: 'Chaabane', email: 'nour.chaabane@example.tn', role: 'user', isActive: true, createdAt: '2026-04-19T18:20:00.000Z', phone: '+216 50 774 219', ordersCount: 2, totalSpent: 118 },
];

/* ── Rendu ────────────────────────────────────────────────────────────── */

const SCREENS: Record<string, { component: React.ComponentType; path: string }> = {
  AdminCoupons: { component: AdminCoupons, path: '/admin/coupons' },
  AdminCustomers: { component: AdminCustomers, path: '/admin/customers' },
  AdminOrders: { component: AdminOrders, path: '/admin/orders' },
  AdminCRM: { component: AdminCRM, path: '/admin/crm' },
  AdminBlog: { component: AdminBlog, path: '/admin/blog' },
};

const demoMessages = [
  { _id: 'm1', name: 'Salma Trabelsi', email: 'salma@example.tn', subject: 'Commande de coffret', message: 'Bonjour, le coffret découverte est-il disponible avant le 20 décembre ? Merci.', status: 'unread', createdAt: '2026-12-09T09:20:00.000Z' },
  { _id: 'm2', name: 'Karim Haddad', email: 'karim@example.tn', subject: 'Atelier mloukhia', message: 'Je souhaite réserver deux places pour l’atelier du 3 janvier.', status: 'read', createdAt: '2026-12-08T15:02:00.000Z' },
  { _id: 'm3', name: 'Nour Chaabane', email: 'nour@example.tn', subject: 'Livraison Sousse', message: 'Quel est le délai de livraison pour Sousse ?', status: 'unread', createdAt: '2026-12-07T11:45:00.000Z' },
];

const demoBlogs = [
  { _id: 'b1', title: 'La mloukhia, plat national tunisien', slug: 'mloukhia-plat-national', excerpt: 'Histoire et gestes d’une recette transmise de génération en génération.', isPublished: true, createdAt: '2026-11-28T10:00:00.000Z' },
  { _id: 'b2', title: 'Récolte d’olives à Chebika', slug: 'recolte-olives-chebika', excerpt: 'Trois jours chez nos producteurs, entre taille, cueillette et pressage.', isPublished: true, createdAt: '2026-11-12T08:30:00.000Z' },
  { _id: 'b3', title: 'Ateliers : programme de janvier', slug: 'ateliers-janvier', excerpt: 'Trois dates pour apprendre les gestes de la cuisine tunisienne.', isPublished: false, createdAt: '2026-12-01T17:10:00.000Z' },
];

const demoOrders = [
  { id: 'ord-2026-0142', status: 'pending', total: 74.5, isPaid: false, createdAt: '2026-12-09T08:12:00.000Z', user: demoUsers[0], items: [{ name: 'Mloukhia premium 500 g', quantity: 2, price: 28 }] },
  { id: 'ord-2026-0141', status: 'shipped', total: 132, isPaid: true, createdAt: '2026-12-08T14:40:00.000Z', user: demoUsers[3], items: [{ name: 'Coffret découverte', quantity: 1, price: 120 }] },
  { id: 'ord-2026-0140', status: 'delivered', total: 46, isPaid: true, createdAt: '2026-12-07T11:05:00.000Z', user: demoUsers[1], items: [{ name: 'Huile d’olive Chebika 1 L', quantity: 2, price: 23 }] },
  { id: 'ord-2026-0139', status: 'cancelled', total: 28, isPaid: false, createdAt: '2026-12-06T16:55:00.000Z', user: demoUsers[2], items: [{ name: 'Mloukhia premium 500 g', quantity: 1, price: 28 }] },
];

(globalThis as { fetch: typeof fetch }).fetch = async () =>
  new Response(JSON.stringify({ orders: demoOrders, pagination: { page: 1, pages: 1, total: demoOrders.length } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

const main = async () => {
  const name = process.argv[2] || 'AdminCoupons';
  const screen = SCREENS[name];
  if (!screen) throw new Error(`Écran inconnu : ${name}. Connus : ${Object.keys(SCREENS).join(', ')}`);

  // Pré-remplissage du cache : aucune requête réseau n'est émise.
  await Promise.all([
    store.dispatch(apiService.util.upsertQueryData('getCoupons', undefined, demoCoupons as never)),
    store.dispatch(apiService.util.upsertQueryData('getAllUsers', undefined, demoUsers as never)),
    store.dispatch(apiService.util.upsertQueryData('getMessages', undefined, demoMessages as never)),
    store.dispatch(apiService.util.upsertQueryData('getBlogs', undefined, demoBlogs as never)),
  ]);

  const html = renderToStaticMarkup(
    React.createElement(
      Provider,
      { store },
      React.createElement(
        MemoryRouter,
        { initialEntries: [screen.path] },
        React.createElement(screen.component),
      ),
    ),
  );

  process.stdout.write(html);
};

void main();
