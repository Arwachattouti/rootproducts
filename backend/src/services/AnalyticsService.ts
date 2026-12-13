import { selectRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';

/**
 * P2-3 (audit phase 1) — UNE seule source de calcul analytique.
 *
 * Il existait deux implémentations concurrentes :
 *  - `AdminController.getAdminAnalytics` (`/api/orders/admin/analytics`),
 *    consommée par l'écran Analyse ;
 *  - `AnalyticsController` (`/api/analytics/summary|realtime|pages`),
 *    implémentée, typée et exposée dans RTK Query… mais **aucun écran ne
 *    l'appelait**.
 *
 * Deux calculs = deux vérités possibles pour le même chiffre. Tout le calcul
 * vit désormais ici ; les deux contrôleurs s'en servent, et l'écran Analyse
 * affiche en plus les pages les plus consultées (fonctionnalité qui existait
 * dans l'API sans consommateur).
 */

const asNumber = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const startOfDay = (offsetDays = 0): Date => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - offsetDays);
  return date;
};

const dayKey = (value: unknown): string => {
  const date = value ? new Date(String(value)) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().toISOString().slice(0, 10) : date.toISOString().slice(0, 10);
};

const visitTimestamp = (visit: Record<string, any>): number =>
  new Date(String(visit.visitedAt ?? visit.visited_at ?? visit.createdAt ?? 0)).getTime();

const visitorKey = (visit: Record<string, any>): string =>
  String(visit.visitorId ?? visit.visitor_id ?? visit.id ?? '');

const round2 = (value: number): number => Math.round(value * 100) / 100;

const loadVisits = async (): Promise<Record<string, any>[]> =>
  selectRows('visits', { order: 'visited_at.desc', limit: 5000 }).catch((error) => {
    logger.warn('Visits unavailable', { error: String(error) });
    return [];
  });

export interface AnalyticsPeriod {
  days: number;
  since: string;
}

export interface AnalyticsSummaryResult {
  period: AnalyticsPeriod;
  totalVisits: number;
  uniqueVisitors: number;
  totalOrders: number;
  paidOrders: number;
  /** CA des commandes non annulées (définition du tableau de bord). */
  totalRevenue: number;
  /** Part réellement encaissée (`is_paid`). */
  paidRevenue: number;
  averageOrderValue: number;
  conversionRate: number;
  newUsers: number;
  graph: { date: string; views: number; visitors: number; revenue: number; orders: number }[];
  topProducts: { id: string; name: string; image: string; quantity: number; revenue: number }[];
  /** Détail quotidien du chiffre d'affaires, tel que l'écran Analyse l'affiche. */
  revenueByDay: { date: string; revenue: number; orders: number }[];
}

/**
 * Bilan d'une période : trafic, commandes, revenu encaissé, meilleures ventes.
 *
 * Choix de calcul (identiques dans les deux contrôleurs depuis ce correctif) :
 *  - les commandes **annulées** sont exclues partout ;
 *  - le chiffre d'affaires suit **la même définition que le tableau de bord**
 *    (commandes non annulées). C'est le point où les deux anciens calculs
 *    divergeaient : l'un comptait les commandes payées, l'autre toutes les
 *    commandes valides, donc le même jour affichait deux totaux différents
 *    dans deux écrans. La part effectivement encaissée est exposée à part
 *    (`paidRevenue`), pour ne rien perdre ;
 *  - la conversion est plafonnée à 100 % (le suivi de visites a démarré avec
 *    le site, un ratio brut supérieur serait trompeur). Ce plafond est appliqué
 *    côté écran, qui affiche le dénominateur utilisé.
 */
export const analyticsSummary = async (days: number): Promise<AnalyticsSummaryResult> => {
  const since = startOfDay(days).getTime();

  const [visits, orders, users] = await Promise.all([
    loadVisits(),
    selectRows('orders', { order: 'created_at.desc', limit: 2000 }),
    selectRows('app_users', { select: 'id,role,created_at', limit: 2000 }).catch(() => []),
  ]);

  const periodVisits = visits.filter((visit) => visitTimestamp(visit) >= since);
  const uniqueVisitors = new Set(periodVisits.map(visitorKey)).size;

  const periodOrders = orders.filter(
    (order) => new Date(String(order.createdAt ?? order.created_at ?? 0)).getTime() >= since,
  );
  const validOrders = periodOrders.filter((order) => order.status !== 'cancelled');
  const paidOrders = validOrders.filter((order) => order.isPaid === true);
  const totalRevenue = validOrders.reduce((sum, order) => sum + asNumber(order.total), 0);
  const paidRevenue = paidOrders.reduce((sum, order) => sum + asNumber(order.total), 0);

  const newUsers = users.filter(
    (user) => new Date(String(user.createdAt ?? user.created_at ?? 0)).getTime() >= since,
  ).length;

  const viewsByDay = new Map<string, { views: number; visitors: Set<string> }>();
  for (const visit of periodVisits) {
    const key = dayKey(visit.visitedAt ?? visit.visited_at);
    const entry = viewsByDay.get(key) || { views: 0, visitors: new Set<string>() };
    entry.views += 1;
    entry.visitors.add(visitorKey(visit));
    viewsByDay.set(key, entry);
  }

  const revenueByDay = new Map<string, { revenue: number; orders: number }>();
  for (const order of validOrders) {
    const key = dayKey(order.createdAt);
    const entry = revenueByDay.get(key) || { revenue: 0, orders: 0 };
    entry.revenue += asNumber(order.total);
    entry.orders += 1;
    revenueByDay.set(key, entry);
  }

  const graph = [...new Set([...viewsByDay.keys(), ...revenueByDay.keys()])]
    .sort()
    .map((date) => ({
      date,
      views: viewsByDay.get(date)?.views ?? 0,
      visitors: viewsByDay.get(date)?.visitors.size ?? 0,
      revenue: round2(revenueByDay.get(date)?.revenue ?? 0),
      orders: revenueByDay.get(date)?.orders ?? 0,
    }));

  const productTotals = new Map<
    string,
    { id: string; name: string; image: string; quantity: number; revenue: number }
  >();
  for (const order of validOrders) {
    for (const item of Array.isArray(order.items) ? order.items : []) {
      const key = String(item.product || item.name || 'inconnu');
      const entry = productTotals.get(key) || {
        id: String(item.product ?? key),
        name: String(item.name ?? 'Produit'),
        image: String(item.image ?? ''),
        quantity: 0,
        revenue: 0,
      };
      entry.quantity += asNumber(item.quantity);
      entry.revenue += asNumber(item.price) * asNumber(item.quantity);
      productTotals.set(key, entry);
    }
  }
  const topProducts = [...productTotals.values()]
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5)
    .map((entry) => ({ ...entry, revenue: round2(entry.revenue) }));

  const revenueByDayList = [...revenueByDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, revenue: round2(value.revenue), orders: value.orders }));

  const totalValidOrderValue = validOrders.reduce((sum, order) => sum + asNumber(order.total), 0);

  return {
    period: { days, since: new Date(since).toISOString() },
    totalVisits: periodVisits.length,
    uniqueVisitors,
    totalOrders: validOrders.length,
    paidOrders: paidOrders.length,
    totalRevenue: round2(totalRevenue),
    paidRevenue: round2(paidRevenue),
    averageOrderValue: validOrders.length ? round2(totalValidOrderValue / validOrders.length) : 0,
    conversionRate: uniqueVisitors > 0 ? round2((validOrders.length / uniqueVisitors) * 100) : 0,
    newUsers,
    graph,
    topProducts,
    revenueByDay: revenueByDayList.length ? revenueByDayList : graph.map(({ date, revenue, orders }) => ({ date, revenue, orders })),
  };
};

/** Pages publiques les plus consultées sur la période. */
export const analyticsTopPages = async (
  days: number,
  limit = 10,
): Promise<{ path: string; views: number; visitors: number }[]> => {
  const since = startOfDay(days).getTime();
  const visits = (await loadVisits()).filter((visit) => visitTimestamp(visit) >= since);

  const pages = new Map<string, { path: string; views: number; visitors: Set<string> }>();
  for (const visit of visits) {
    const path = String(visit.path ?? '/');
    const entry = pages.get(path) || { path, views: 0, visitors: new Set<string>() };
    entry.views += 1;
    entry.visitors.add(visitorKey(visit));
    pages.set(path, entry);
  }

  return [...pages.values()]
    .map((entry) => ({ path: entry.path, views: entry.views, visitors: entry.visitors.size }))
    .sort((a, b) => b.views - a.views)
    .slice(0, limit);
};

/** Visiteurs actifs sur les `windowMinutes` dernières minutes. */
export const analyticsRealtime = async (
  windowMinutes = 5,
): Promise<{ activeVisitors: number; views: number; windowMinutes: number; pages: { path: string; views: number; visitors: number }[] }> => {
  const visits = await loadVisits();
  const threshold = Date.now() - windowMinutes * 60 * 1000;
  const recent = visits.filter((visit) => visitTimestamp(visit) >= threshold);

  const pages = new Map<string, { path: string; views: number; visitors: Set<string> }>();
  for (const visit of recent) {
    const path = String(visit.path ?? '/');
    const entry = pages.get(path) || { path, views: 0, visitors: new Set<string>() };
    entry.views += 1;
    entry.visitors.add(visitorKey(visit));
    pages.set(path, entry);
  }

  return {
    activeVisitors: new Set(recent.map(visitorKey)).size,
    views: recent.length,
    windowMinutes,
    pages: [...pages.values()]
      .map((entry) => ({ path: entry.path, views: entry.views, visitors: entry.visitors.size }))
      .sort((a, b) => b.views - a.views),
  };
};
