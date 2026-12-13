/**
 * Tests du tableau de bord admin (données réelles Supabase, sans base).
 *
 * Remplace l'ancienne suite `orderStats.test.ts` (agrégations MongoDB),
 * qui ne pouvait plus s'exécuter en production.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const rows: Record<string, any[]> = {};

jest.mock('../db/supabaseRest', () => ({
    selectRows: jest.fn(async (table: string, options: any = {}) => (rows[table] || []).slice(0, options.limit || 1000)),
    selectOne: jest.fn(async () => null),
    insertRow: jest.fn(async () => ({})),
    updateRows: jest.fn(async () => []),
    deleteRows: jest.fn(async () => true),
    upsertRow: jest.fn(async () => ({})),
    healthCheck: jest.fn(async () => ({})),
}));

import { getAdminDashboardStats, getAdminAnalytics, getAdminInventoryAlerts } from '../controllers/AdminController';

const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000).toISOString();

const run = async (handler: any, req: any = { query: {} }) =>
    new Promise<any>((resolve) => {
        const res = {
            statusCode: 200,
            payload: null as any,
            status(code: number) { this.statusCode = code; return this; },
            json(body: any) { this.payload = body; resolve({ status: this.statusCode, body }); },
        };
        handler(req, res);
    });

beforeEach(() => {
    for (const key of Object.keys(rows)) delete rows[key];

    rows.orders = [
        { id: 'o1', userId: 'u1', total: '22.20', status: 'delivered', isPaid: true, createdAt: iso(0), items: [{ product: 'p1', name: 'Laurier', quantity: 2, price: 3.5 }] },
        { id: 'o2', userId: 'u2', total: '18.80', status: 'confirmed', isPaid: false, createdAt: iso(1), items: [{ product: 'p3', name: 'Couscous', quantity: 2, price: 5 }] },
        { id: 'o3', userId: 'u3', total: '23.00', status: 'shipped', isPaid: false, createdAt: iso(3), items: [{ product: 'p4', name: 'Dattes', quantity: 3, price: 6 }] },
        { id: 'o4', userId: 'u1', total: '16.00', status: 'cancelled', isPaid: false, createdAt: iso(2), items: [{ product: 'p5', name: 'Pain', quantity: 2, price: 5.5 }] },
        { id: 'o5', userId: 'u2', total: '10.00', status: 'pending', isPaid: false, createdAt: iso(20), items: [] },
    ];
    // Colonnes telles que PostgREST les renvoie (`alert_threshold`, aliasé
    // ensuite par toApiRow) : un nom inventé en fixture masquerait un 500 réel.
    rows.products = [
        { id: 'p1', name: 'Laurier', countInStock: 0, alertThreshold: 5, variations: [], isDemo: false, images: [] },
        { id: 'p2', name: 'Verveine', countInStock: 40, alertThreshold: 5, variations: [], isDemo: false, images: [] },
        { id: 'p3', name: 'Couscous', countInStock: 3, alertThreshold: 10, variations: [], isDemo: true, images: [] },
    ];
    rows.app_users = [
        { id: 'u1', createdAt: iso(2) },
        { id: 'u2', createdAt: iso(40) },
        { id: 'u3', createdAt: iso(60) },
    ];
    rows.visits = [
        { id: 'v1', visitorId: 'a', createdAt: iso(0) },
        { id: 'v2', visitorId: 'b', createdAt: iso(1) },
    ];
    rows.marketing_metrics = [];
});

describe('getAdminDashboardStats', () => {
    it('exclut les commandes annulées du chiffre d’affaires', async () => {
        const { status, body } = await run(getAdminDashboardStats);
        expect(status).toBe(200);
        expect(body.totalRevenue).toBe(74); // 22.2 + 18.8 + 23 + 10, sans les 16 annulés
        expect(body.revenueToday).toBe(22.2);
        expect(body.cancelledOrders).toBe(1);
    });

    it('renvoie le contrat complet attendu par le frontend', async () => {
        const { body } = await run(getAdminDashboardStats);
        for (const key of [
            'totalRevenue', 'revenueToday', 'revenueYesterday', 'revenueWeek', 'totalOrdersToday',
            'totalOrders', 'avgOrderValue', 'conversionRate', 'newCustomers', 'recurringCustomers',
            'ltv', 'visitorsToday', 'revenueGrowth', 'ordersGrowth', 'customersGrowth',
            'avgOrderGrowth', 'newUsersCount', 'salesHistory', 'marketing', 'alerts',
        ]) {
            expect(body).toHaveProperty(key);
        }
        expect(body.alerts).toHaveProperty('badRoas');
        expect(body.alerts).toHaveProperty('highAbandonment');
        expect(body.alerts).toHaveProperty('highPendingOrders');
        // P2-1 : les paniers réels remplacent les champs jamais renvoyés.
        expect(Array.isArray(body.openCarts)).toBe(true);
    });

    it('plafonne le taux de conversion à 100 %', async () => {
        const { body } = await run(getAdminDashboardStats);
        expect(body.conversionRate).toBeLessThanOrEqual(100);
        expect(body.conversionRate).toBeGreaterThanOrEqual(0);
    });

    it('produit un historique continu de 30 jours', async () => {
        const { body } = await run(getAdminDashboardStats);
        expect(body.salesHistory).toHaveLength(30);
        const dates = body.salesHistory.map((point: any) => point.date);
        expect(new Set(dates).size).toBe(30);
        expect(dates).toEqual([...dates].sort());
        expect(body.salesHistory.reduce((sum: number, p: any) => sum + p.revenue, 0)).toBeGreaterThan(0);
    });

    it('compte les clients récurrents (au moins 2 commandes valides)', async () => {
        const { body } = await run(getAdminDashboardStats);
        expect(body.recurringCustomers).toBe(1); // u2 : o2 + o5
    });

    it('ne compte que les produits publiés et signale les stocks faibles', async () => {
        const { body } = await run(getAdminDashboardStats);
        expect(body.publishedProducts).toBe(2); // p3 est une démo
        expect(body.lowStockProducts).toBe(2); // Laurier (0) + Couscous (3 <= 10)
    });
});

describe('getAdminDashboardStats — robustesse (cas de la base presque vide)', () => {
    it('répond 200 avec une base totalement vide', async () => {
        rows.orders = [];
        rows.products = [];
        rows.app_users = [];
        rows.visits = [];

        const { status, body } = await run(getAdminDashboardStats);
        expect(status).toBe(200);
        expect(body.totalRevenue).toBe(0);
        expect(body.conversionRate).toBe(0);
        expect(body.ltv).toBe(0);
        expect(body.salesHistory).toHaveLength(30);
        expect(body.alerts).toEqual({ badRoas: false, highAbandonment: false, highPendingOrders: false });
    });

    it('survit à l’absence des tables secondaires (visites, produits, clients)', async () => {
        rows.visits = undefined as any;
        rows.products = undefined as any;
        rows.app_users = undefined as any;

        const { status, body } = await run(getAdminDashboardStats);
        expect(status).toBe(200);
        expect(body.totalOrders).toBe(5);
        expect(body.publishedProducts).toBe(0);
        expect(body.lowStockProducts).toBe(0);
    });

    it('ignore les montants illisibles au lieu de produire NaN', async () => {
        rows.orders = [
            { id: 'x1', userId: 'u1', total: 'inconnu', status: 'delivered', createdAt: iso(1), items: [] },
            { id: 'x2', userId: 'u1', total: null, status: 'pending', createdAt: iso(2), items: [] },
        ];

        const { status, body } = await run(getAdminDashboardStats);
        expect(status).toBe(200);
        expect(body.totalRevenue).toBe(0);
        expect(Number.isNaN(body.avgOrderValue)).toBe(false);
        expect(Number.isNaN(body.conversionRate)).toBe(false);
    });

    it('accepte alertThreshold et alert_threshold (alias camel/snake)', async () => {
        rows.products = [
            { id: 'p1', name: 'A', countInStock: 2, alertThreshold: 5, variations: [], isDemo: false },
            { id: 'p2', name: 'B', countInStock: 2, alert_threshold: 5, variations: [], isDemo: false },
            { id: 'p3', name: 'C', countInStock: 99, alertThreshold: 5, variations: [], isDemo: false },
        ];

        const { body } = await run(getAdminDashboardStats);
        expect(body.lowStockProducts).toBe(2);
    });
});

describe('getAdminAnalytics', () => {
    it('calcule un panier moyen cohérent et exclut les annulées', async () => {
        const { body } = await run(getAdminAnalytics, { query: { days: '30' } });
        expect(body.totalOrders).toBe(4);
        expect(body.totalRevenue).toBe(74);
        expect(body.paidRevenue).toBe(22.2);
        expect(body.averageOrderValue).toBe(18.5);
        expect(body.topProducts[0]).toMatchObject({ name: 'Dattes', quantity: 3 });
    });

    it('donne le MÊME chiffre d’affaires que le tableau de bord (P2-3)', async () => {
        // Avant ce correctif, les deux écrans utilisaient deux calculs : l'un
        // comptait toutes les commandes valides, l'autre seulement les payées.
        const analytics = await run(getAdminAnalytics, { query: { days: '30' } });
        const dashboard = await run(getAdminDashboardStats);
        expect(analytics.body.totalRevenue).toBe(dashboard.body.totalRevenue);
    });

    it('expose les pages les plus vues (jamais affichées avant P2-3)', async () => {
        rows.visits = [
            { id: 'v1', visitorId: 'a', path: '/products', visitedAt: iso(0) },
            { id: 'v2', visitorId: 'b', path: '/products', visitedAt: iso(0) },
            { id: 'v3', visitorId: 'a', path: '/', visitedAt: iso(1) },
        ];
        const { body } = await run(getAdminAnalytics, { query: { days: '30' } });
        expect(body.topPages[0]).toMatchObject({ path: '/products', views: 2, visitors: 2 });
        expect(body.graph.length).toBeGreaterThan(0);
    });
});

describe('paniers en cours (P2-1)', () => {
    it('calcule le contenu réel des paniers et écarte les paniers vides', async () => {
        const old = new Date(Date.now() - 30 * 3600 * 1000).toISOString();
        rows.carts = [
            { id: 'c1', userId: 'u1', items: [{ product: 'p1', quantity: 2 }], updatedAt: old },
            { id: 'c2', userId: 'u2', items: [{ product: 'p2', quantity: 1 }], updatedAt: iso(0) },
            { id: 'c3', userId: 'u3', items: [], updatedAt: iso(0) },
        ];
        // Le prix est relu dans le catalogue : un panier n'en stocke aucun.
        const { body } = await run(getAdminDashboardStats);
        expect(body.openCarts).toHaveLength(2);
        const saved = body.openCarts.find((cart: any) => cart.id === 'c1');
        expect(saved.itemCount).toBe(2);
        // Les comptes de la fixture n'ont ni prénom ni e-mail : on vérifie la
        // forme du contrat, pas une valeur inventée.
        expect(saved).toHaveProperty('user');
        // Une seule ligne a plus de 24 h sans mouvement : l'alerte reste fausse
        // (seuil à 3 paniers).
        expect(body.alerts.highAbandonment).toBe(false);
    });

    it('signale les commandes à confirmer séparément des paniers', async () => {
        rows.carts = [
            { id: 'c1', userId: 'u1', items: [{ product: 'p1', quantity: 1 }], updatedAt: iso(0) },
        ];
        const { body } = await run(getAdminDashboardStats);
        // 1 commande pending sur 5 = 20 % : sous le seuil de 50 %.
        expect(body.pendingOrdersCount).toBe(1);
        expect(body.alerts.highPendingOrders).toBe(false);
    });
});

describe('getAdminInventoryAlerts', () => {
    it('distingue rupture et stock faible', async () => {
        const { body } = await run(getAdminInventoryAlerts);
        const laurier = body.alerts.find((a: any) => a.product === 'Laurier');
        const couscous = body.alerts.find((a: any) => a.product === 'Couscous');
        expect(laurier.alertType).toBe('out_of_stock');
        expect(laurier.severity).toBe('high');
        expect(couscous.alertType).toBe('low_stock');
        expect(body.alerts.some((a: any) => a.product === 'Verveine')).toBe(false);
    });
});
