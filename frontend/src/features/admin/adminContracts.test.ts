import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Garde-fous du back-office : ces tests empêchent les régressions qui
 * rendaient /admin inutilisable (écrans appelant des routes inexistantes).
 *
 * Ils ne touchent ni au réseau ni à la base : ils vérifient les contrats
 * entre le frontend et l'API.
 */

// Vitest s'exécute depuis frontend/ : les sources backend sont un cran au-dessus.
const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const readBackend = (path: string) => readFileSync(resolve(process.cwd(), '..', path), 'utf8');

const ADMIN_PAGES = [
  'AdminOrders',
  'AdminProducts',
  'AdminReturns',
  'AdminInventory',
  'AdminAnalytics',
  'AdminDashboard',
];

describe('back-office : aucune route /api/admin/* inexistante', () => {
  it.each(ADMIN_PAGES)('%s n’appelle pas d’endpoint fantôme', (page) => {
    const source = read(`src/pages/admin/${page}.tsx`);
    expect(source).not.toMatch(/['"`]\/api\/admin\//);
  });

  it.each(ADMIN_PAGES)('%s appelle une route réellement montée', (page) => {
    const source = read(`src/pages/admin/${page}.tsx`);
    const calls = [...source.matchAll(/fetch\(\s*[`'"]([^`'"]+)[`'"]/g)].map((match) => match[1]);
    const known = [
      /^\/api\/orders/,
      /^\/api\/products/,
      /^\/api\/returns/,
      /^\/api\/blogs/,
      /^\/api\/users/,
      /^\/api\/settings/,
      /^\/api\/coupons/,
      /^\/api\/messages/,
      /^\/api\/inventory/,
      /^\/api\/analytics/,
    ];
    for (const call of calls) {
      expect(known.some((prefix) => prefix.test(call)), `route inconnue : ${call}`).toBe(true);
    }
  });
});

describe('back-office : contrat AdminStats (backend ↔ tableau de bord)', () => {
  const controller = readBackend('backend/src/controllers/AdminController.ts');
  const types = read('src/types/index.ts');

  const dashboardFields = [
    'totalRevenue',
    'revenueToday',
    'revenueYesterday',
    'revenueWeek',
    'totalOrdersToday',
    'totalOrders',
    'avgOrderValue',
    'conversionRate',
    'newCustomers',
    'recurringCustomers',
    'ltv',
    'visitorsToday',
    'revenueGrowth',
    'ordersGrowth',
    'customersGrowth',
    'avgOrderGrowth',
    'newUsersCount',
    'salesHistory',
  ];

  it.each(dashboardFields)('le backend renvoie « %s »', (field) => {
    expect(controller).toMatch(new RegExp(`\\b${field}\\b`));
    expect(types).toMatch(new RegExp(`\\b${field}\\b`));
  });

  it('le tableau de bord n’utilise plus les agrégations MongoDB', () => {
    expect(controller).not.toMatch(/mongoose|OrderModel|VisitModel|UserModel/);
  });

  it('le taux de conversion est plafonné (données de visites partielles)', () => {
    expect(controller).toMatch(/Math\.min\(100/);
  });

  it('l’historique de ventes couvre 30 jours continus', () => {
    expect(controller).toMatch(/for \(let offset = 29; offset >= 0; offset -= 1\)/);
  });

  it('les commandes annulées ne comptent pas dans le chiffre d’affaires', () => {
    expect(controller).toMatch(/status !== 'cancelled'/);
  });
});

describe('back-office : catalogue réellement modifiable', () => {
  it('la page produits n’a plus de boutons morts', () => {
    const source = read('src/pages/admin/AdminProducts.tsx');
    expect(source).toMatch(/isNew \? 'POST' : 'PUT'/);
    expect(source).toMatch(/\/api\/products\/\$\{editing\}/);
    expect(source).toMatch(/method: 'DELETE'/);
    expect(source).not.toMatch(/<Button>\+ Add Product<\/Button>/);
  });

  it('le formulaire produit respecte le schéma de validation du backend', () => {
    const backend = readBackend('backend/src/validations/ProductValidation.ts');
    const page = read('src/pages/admin/AdminProducts.tsx');
    for (const field of ['name', 'price', 'description', 'images', 'category', 'countInStock']) {
      expect(backend, `champ backend manquant : ${field}`).toMatch(new RegExp(`\\b${field}:`));
      expect(page, `champ admin manquant : ${field}`).toMatch(new RegExp(`\\b${field}:`));
    }
  });

  it('les écritures directes passent par les en-têtes CSRF', () => {
    const page = read('src/pages/admin/AdminProducts.tsx');
    expect(page).toMatch(/writeHeaders/);
    const helper = read('src/utils/csrf.ts');
    expect(helper).toMatch(/x-csrf-token/);
    expect(helper).toMatch(/csrf-token/);
  });

  it('les images sont envoyées sous forme de tableau, jamais de texte brut', () => {
    const page = read('src/pages/admin/AdminProducts.tsx');
    expect(page).toMatch(/images: splitList\(form\.images\)/);
  });
});
