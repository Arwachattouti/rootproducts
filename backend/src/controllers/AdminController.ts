import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { selectOne, selectRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';

/**
 * API d'administration — alimentée par les données réelles (Supabase).
 *
 * Réponse unique attendue par le tableau de bord (frontend/src/types AdminStats).
 * Remplace les agrégations MongoDB (jamais disponibles en production) qui
 * faisaient échouer /admin, /admin/orders, /admin/products, etc.
 */

const dayKey = (value: unknown): string => {
  const date = value ? new Date(String(value)) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().toISOString().slice(0, 10) : date.toISOString().slice(0, 10);
};

const startOfDay = (offsetDays = 0): Date => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - offsetDays);
  return date;
};

const asNumber = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * `visits` n'expose pas `created_at` mais `visited_at` (aliasée `visitedAt`
 * par toApiRow). On tolère les trois graphies pour ne jamais comparer des
 * dates invalides (NaN) et afficher silencieusement zéro visiteur.
 */
const visitTimestamp = (visit: Record<string, any>): number =>
  new Date(String(visit.visitedAt ?? visit.visited_at ?? visit.createdAt ?? 0)).getTime();

const round2 = (value: number): number => Math.round(value * 100) / 100;

const growth = (current: number, previous: number): number =>
  previous > 0 ? round2(((current - previous) / previous) * 100) : current > 0 ? 100 : 0;

/** Produits réellement vendus (hors commandes annulées), à partir des lignes JSON. */
const aggregateSoldProducts = (orders: Record<string, any>[], days: number) => {
  const since = startOfDay(days).getTime();
  const totals = new Map<string, { _id: string; name: string; image: string; quantity: number; revenue: number }>();
  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    if (new Date(String(order.createdAt)).getTime() < since) continue;
    for (const item of Array.isArray(order.items) ? order.items : []) {
      const key = String(item.product || item.name || 'inconnu');
      const current = totals.get(key) || { _id: key, name: item.name || 'Produit', image: item.image || '', quantity: 0, revenue: 0 };
      current.quantity += asNumber(item.quantity);
      current.revenue += asNumber(item.price) * asNumber(item.quantity);
      totals.set(key, current);
    }
  }
  return [...totals.values()].sort((a, b) => b.quantity - a.quantity);
};

/**
 * GET /api/orders/stats — contrat attendu par UnifiedDashboard (AdminStats).
 */
export const getAdminDashboardStats = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    // Les noms de colonnes sont ceux du schéma Postgres (`alert_threshold`,
    // documenté dans supabase/migrations). Une colonne inexistante faisait
    // échouer la requête PostgREST, donc tout le tableau de bord en 500.
    //
    // Les tables secondaires sont tolérantes : si l'une manque (base plus
    // ancienne, migration non jouée), le dashboard s'affiche quand même avec
    // ses chiffres de vente, au lieu de renvoyer une erreur globale.
    const [orders, products, users, visits] = await Promise.all([
      selectRows('orders', { limit: 2000 }),
      selectRows('products', { limit: 1000, select: 'id,name,count_in_stock,alert_threshold,variations,is_demo' })
        .catch(() => []),
      selectRows('app_users', { filters: { role: 'customer' }, limit: 2000, select: 'id,created_at,is_active' })
        .catch(() => []),
      selectRows('visits', { limit: 2000, order: 'visited_at.desc' }).catch(() => []),
    ]);

    const today = startOfDay().getTime();
    const yesterday = startOfDay(1).getTime();
    const week = startOfDay(7).getTime();
    const previousWeek = startOfDay(14).getTime();

    const validOrders = orders.filter((order) => order.status !== 'cancelled');
    const revenue = (list: Record<string, any>[]) => list.reduce((sum, order) => sum + asNumber(order.total), 0);

    const ordersToday = validOrders.filter((o) => new Date(String(o.createdAt)).getTime() >= today);
    const ordersYesterday = validOrders.filter((o) => {
      const time = new Date(String(o.createdAt)).getTime();
      return time >= yesterday && time < today;
    });
    const ordersWeek = validOrders.filter((o) => new Date(String(o.createdAt)).getTime() >= week);
    const ordersPreviousWeek = validOrders.filter((o) => {
      const time = new Date(String(o.createdAt)).getTime();
      return time >= previousWeek && time < week;
    });

    const revenueToday = revenue(ordersToday);
    const revenueYesterday = revenue(ordersYesterday);
    const revenueWeek = revenue(ordersWeek);
    const revenuePreviousWeek = revenue(ordersPreviousWeek);
    const totalRevenue = revenue(validOrders);
    const averageOrderValue = validOrders.length ? totalRevenue / validOrders.length : 0;

    const visitorsToday = visits.filter((visit) => visitTimestamp(visit) >= today).length;
    const visitorsWeek = visits.filter((visit) => visitTimestamp(visit) >= week).length;
    // Plafonné : le suivi des visites démarre avec le site, un ratio brut
    // supérieur à 100 % serait trompeur.
    const conversionRate = visitorsWeek > 0 ? Math.min(100, (ordersWeek.length / visitorsWeek) * 100) : 0;

    const newCustomersWeek = users.filter((user) => new Date(String(user.createdAt)).getTime() >= week).length;
    const newCustomersPreviousWeek = users.filter((user) => {
      const time = new Date(String(user.createdAt)).getTime();
      return time >= previousWeek && time < week;
    }).length;
    const customersWithOrders = new Set(validOrders.map((order) => order.userId));
    const ordersPerCustomer = new Map<string, number>();
    for (const order of validOrders) {
      ordersPerCustomer.set(String(order.userId), (ordersPerCustomer.get(String(order.userId)) || 0) + 1);
    }
    const recurringCustomers = [...ordersPerCustomer.values()].filter((count) => count >= 2).length;
    const revenueByCustomer = new Map<string, number>();
    for (const order of validOrders) {
      revenueByCustomer.set(String(order.userId), (revenueByCustomer.get(String(order.userId)) || 0) + asNumber(order.total));
    }
    const ltv = revenueByCustomer.size
      ? [...revenueByCustomer.values()].reduce((sum, value) => sum + value, 0) / revenueByCustomer.size
      : 0;

    // Historique quotidien (30 derniers jours) pour le graphique
    const history = new Map<string, number>();
    for (const order of validOrders) {
      const date = dayKey(order.createdAt);
      history.set(date, (history.get(date) || 0) + asNumber(order.total));
    }
    const salesHistory: { date: string; revenue: number }[] = [];
    for (let offset = 29; offset >= 0; offset -= 1) {
      const date = startOfDay(offset).toISOString().slice(0, 10);
      salesHistory.push({ date, revenue: round2(history.get(date) || 0) });
    }

    // Marketing (table marketing_metrics, saisie manuelle admin)
    const marketingRows = await selectRows('marketing_metrics', { order: 'metric_date.desc', limit: 30 }).catch(() => []);
    const latest = marketingRows[0] || {};
    const marketing = {
      spend: asNumber(latest.spend),
      roas: asNumber(latest.roas),
      cpm: asNumber(latest.cpm),
      ctr: asNumber(latest.ctr),
      cpc: asNumber(latest.cpc),
      cr: asNumber(latest.conversionRate),
    };

    // P2-1 (audit phase 1) : l'onglet « Mouvement clients » lisait deux champs
    // que cette réponse ne contenait pas — les listes restaient donc vides avec
    // un message rassurant. On calcule maintenant les vrais paniers en cours
    // (table `carts`, dont chaque ligne a déjà un `updated_at`), et on retire
    // `undecidedCustomers`, qui n'a jamais eu de source de données.
    const openCarts = await selectRows('carts', {
      limit: 200,
      order: 'updated_at.desc',
      select: 'id,user_id,items,updated_at',
    }).catch(() => []);
    const cartRows = openCarts
      .map((cart) => {
        const items = Array.isArray(cart.items) ? cart.items : [];
        const lines = items.filter((item: any) => Number(item?.quantity) > 0);
        return { cart, lines };
      })
      .filter(({ lines }) => lines.length > 0)
      .slice(0, 20);

    const cartUserIds = [...new Set(cartRows.map(({ cart }) => String(cart.userId)))];
    const cartUsers = await Promise.all(
      cartUserIds.map((id) =>
        selectOne<Record<string, any>>('app_users', { id }, 'id,first_name,last_name,email,phone')
          .catch(() => null),
      ),
    );
    const usersById = new Map(cartUsers.filter(Boolean).map((user: any) => [String(user.id), user]));

    // Les prix sont relus dans le catalogue : un panier n'en stocke aucun.
    const cartProductIds = [...new Set(
      cartRows.flatMap(({ lines }) => lines.map((item: any) => String(item.product))),
    )];
    const cartProducts = await Promise.all(
      cartProductIds.map((id) =>
        selectOne<Record<string, any>>('products', { id }, 'id,name,price,count_in_stock,variations')
          .catch(() => null),
      ),
    );
    const productsById = new Map(cartProducts.filter(Boolean).map((product: any) => [String(product.id), product]));

    const openCartsList = cartRows.map(({ cart, lines }) => {
      const user = usersById.get(String(cart.userId));
      const total = lines.reduce((sum: number, item: any) => {
        const product: any = productsById.get(String(item.product));
        if (!product) return sum;
        const variation = item.variationId
          ? (product.variations || []).find((candidate: any) => String(candidate._id) === String(item.variationId))
          : null;
        const unitPrice = asNumber(variation?.price ?? product.price);
        return sum + unitPrice * asNumber(item.quantity);
      }, 0);
      return {
        id: cart.id,
        userId: cart.userId,
        updatedAt: cart.updatedAt,
        updatedAtMs: new Date(String(cart.updatedAt)).getTime(),
        itemCount: lines.reduce((sum: number, item: any) => sum + asNumber(item.quantity), 0),
        total: round2(total),
        user: user
          ? {
              firstName: user.firstName || '',
              lastName: user.lastName || '',
              email: user.email || '',
              phone: user.phone || '',
            }
          : null,
      };
    });

    // P2-2 : l'ancienne alerte comparait le ratio de commandes `pending` et
    // s'affichait sous le libellé « paniers abandonnés ». Ce sont deux choses
    // différentes : les commandes non confirmées sont calculées ici, les
    // paniers en cours le sont depuis `carts`.
    const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
    const pendingOrdersRate = orders.length ? pendingOrdersCount / orders.length : 0;
    const staleCartsCount = openCartsList.filter(
      ({ updatedAtMs }) => Number.isFinite(updatedAtMs) && Date.now() - updatedAtMs >= 24 * 3600 * 1000,
    ).length;

    res.status(200).json({
      totalRevenue: round2(totalRevenue),
      revenueToday: round2(revenueToday),
      revenueYesterday: round2(revenueYesterday),
      revenueWeek: round2(revenueWeek),
      totalOrdersToday: ordersToday.length,
      totalOrders: orders.length,
      avgOrderValue: round2(averageOrderValue),
      conversionRate: round2(conversionRate),
      newCustomers: newCustomersWeek,
      recurringCustomers,
      ltv: round2(ltv),
      visitorsToday,
      revenueGrowth: growth(revenueWeek, revenuePreviousWeek),
      ordersGrowth: growth(ordersWeek.length, ordersPreviousWeek.length),
      customersGrowth: growth(newCustomersWeek, newCustomersPreviousWeek),
      avgOrderGrowth: growth(
        ordersWeek.length ? revenueWeek / ordersWeek.length : 0,
        ordersPreviousWeek.length ? revenuePreviousWeek / ordersPreviousWeek.length : 0,
      ),
      newUsersCount: newCustomersWeek,
      salesHistory,
      marketing,
      alerts: {
        badRoas: marketing.spend > 0 && marketing.roas > 0 && marketing.roas < 1.5,
        // Conservé pour les clients existants, mais avec le bon calcul : plus
        // de la moitié des commandes attendent une confirmation.
        highPendingOrders: pendingOrdersRate > 0.5 && pendingOrdersCount >= 3,
        highAbandonment: staleCartsCount >= 3,
      },
      pendingOrdersCount,
      openCarts: openCartsList,
      // Chiffres utiles au reste du back-office
      pendingOrders: orders.filter((o) => o.status === 'pending').length,
      confirmedOrders: orders.filter((o) => o.status === 'confirmed').length,
      shippedOrders: orders.filter((o) => o.status === 'shipped').length,
      deliveredOrders: orders.filter((o) => o.status === 'delivered').length,
      cancelledOrders: orders.filter((o) => o.status === 'cancelled').length,
      paidOrders: orders.filter((o) => o.isPaid).length,
      lowStockProducts: products.filter((product) => {
        const variations = Array.isArray(product.variations) ? product.variations : [];
        const stock = variations.length
          ? variations.reduce((sum: number, v: any) => sum + asNumber(v.countInStock), 0)
          : asNumber(product.countInStock);
        const threshold = asNumber(product.alertThreshold ?? product.alert_threshold ?? product.lowStockThreshold) || 5;
        return stock <= threshold;
      }).length,
      publishedProducts: products.filter((product) => !product.isDemo).length,
    });
  } catch (error: any) {
    logger.error('Admin dashboard stats failed', { error: error.message });
    res.status(500).json({ success: false, message: 'Impossible de calculer les statistiques.' });
  }
};

/**
 * GET /api/orders/admin/analytics — écran Analyse (30 derniers jours).
 */
export const getAdminAnalytics = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const days = Math.min(Math.max(parseInt(String(req.query.days || '30'), 10) || 30, 1), 365);
    const orders = await selectRows('orders', { limit: 2000 });
    const visits = await selectRows('visits', { limit: 2000, order: 'visited_at.desc' }).catch(() => []);

    const since = startOfDay(days).getTime();
    const periodOrders = orders.filter((order) => new Date(String(order.createdAt)).getTime() >= since);
    const validPeriod = periodOrders.filter((order) => order.status !== 'cancelled');
    const totalRevenue = validPeriod.reduce((sum, order) => sum + asNumber(order.total), 0);

    const uniqueVisitors = new Set(
      visits
        .filter((visit) => visitTimestamp(visit) >= since)
        .map((visit) => String(visit.visitorId || visit.id)),
    ).size;

    const perDay = new Map<string, { revenue: number; orders: number }>();
    for (const order of validPeriod) {
      const date = dayKey(order.createdAt);
      const current = perDay.get(date) || { revenue: 0, orders: 0 };
      current.revenue += asNumber(order.total);
      current.orders += 1;
      perDay.set(date, current);
    }

    res.status(200).json({
      totalRevenue: round2(totalRevenue),
      totalOrders: validPeriod.length,
      averageOrderValue: validPeriod.length ? round2(totalRevenue / validPeriod.length) : 0,
      conversionRate: uniqueVisitors > 0 ? round2((validPeriod.length / uniqueVisitors) * 100) : 0,
      uniqueVisitors,
      topProducts: aggregateSoldProducts(orders, days).slice(0, 5),
      revenueByDay: [...perDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, v]) => ({ date, ...v, revenue: round2(v.revenue) })),
    });
  } catch (error: any) {
    logger.error('Admin analytics failed', { error: error.message });
    res.status(500).json({ success: false, message: 'Impossible de calculer l’analyse.' });
  }
};

/**
 * GET /api/inventory/alerts — écran Inventaire (style alerte d'origine).
 */
export const getAdminInventoryAlerts = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const products = await selectRows('products', { limit: 1000 });
    const alerts = products.flatMap((product: Record<string, any>) => {
      const threshold = asNumber(product.alertThreshold ?? product.alert_threshold ?? product.lowStockThreshold) || 10;
      const variations = Array.isArray(product.variations) ? product.variations : [];
      const stock = variations.length
        ? variations.reduce((sum: number, variation: any) => sum + asNumber(variation.countInStock), 0)
        : asNumber(product.countInStock);
      if (stock > threshold) return [];
      const outOfStock = stock <= 0;
      return [{
        _id: `alert-${product.id}`,
        id: product.id,
        productId: product.id,
        product: product.name,
        image: Array.isArray(product.images) ? product.images[0] || '' : '',
        currentStock: stock,
        alertThreshold: threshold,
        severity: outOfStock ? 'high' : stock <= threshold / 2 ? 'medium' : 'low',
        alertType: outOfStock ? 'out_of_stock' : 'low_stock',
        acknowledged: false,
      }];
    });
    res.status(200).json({ alerts, total: alerts.length });
  } catch (error: any) {
    logger.error('Inventory alerts failed', { error: error.message });
    res.status(500).json({ success: false, message: 'Impossible de charger les alertes de stock.' });
  }
};

/** Les alertes sont recalculées à chaque chargement : l'acquittement est acquitté côté API. */
export const acknowledgeInventoryAlert = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  res.status(200).json({
    success: true,
    message: 'Alerte marquée comme vue pour cette session. Elle réapparaîtra tant que le stock n’est pas réapprovisionné.',
    alertId: req.params.id,
  });
};

/**
 * GET /api/orders/admin/customers — liste des clients avec leurs achats réels.
 */
export const getAdminCustomerInsights = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const [users, orders] = await Promise.all([
      selectRows('app_users', { filters: { role: 'customer' }, limit: 1000, order: 'created_at.desc' }),
      selectRows('orders', { limit: 2000 }),
    ]);
    const stats = new Map<string, { orders: number; spent: number; lastOrder: string | null }>();
    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      const key = String(order.userId);
      const current = stats.get(key) || { orders: 0, spent: 0, lastOrder: null };
      current.orders += 1;
      current.spent += asNumber(order.total);
      const created = String(order.createdAt);
      if (!current.lastOrder || created > current.lastOrder) current.lastOrder = created;
      stats.set(key, current);
    }
    res.status(200).json(users.map((user: Record<string, any>) => ({
      ...user,
      orderCount: stats.get(String(user.id))?.orders || 0,
      totalSpent: round2(stats.get(String(user.id))?.spent || 0),
      lastOrderAt: stats.get(String(user.id))?.lastOrder || null,
    })));
  } catch (error: any) {
    logger.error('Customer insights failed', { error: error.message });
    res.status(500).json({ success: false, message: 'Impossible de charger les clients.' });
  }
};
