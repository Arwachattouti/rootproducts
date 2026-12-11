import { Request, Response } from 'express';
import { selectRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';

/**
 * Analyse d'audience et de ventes.
 *
 * Réécrit sur Supabase (PostgREST) : la version précédente utilisait les
 * agrégations Mongoose (`$group`, `$dateToString`) alors que Mongoose n'est
 * jamais connecté en production. Les trois routes renvoyaient donc 500.
 *
 * Côté back-office, l'écran Analyse utilise `/api/orders/admin/analytics` ;
 * ces routes-ci servent le suivi de trafic et restent l'API publique du
 * module.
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

const visitorKey = (visit: Record<string, any>): string => String(visit.visitorId ?? visit.visitor_id ?? visit.id ?? '');

const round2 = (value: number): number => Math.round(value * 100) / 100;

const requestedDays = (req: Request, fallback = 30): number => {
  const raw = parseInt(String(req.query.days ?? fallback), 10);
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(Math.max(raw, 1), 365);
};

const loadVisits = async (): Promise<Record<string, any>[]> =>
  selectRows('visits', { order: 'visited_at.desc', limit: 5000 }).catch((error) => {
    logger.warn('Visits unavailable', { error: String(error) });
    return [];
  });

/**
 * GET /api/analytics/summary?days=30
 * Trafic, commandes, revenu encaissé et produits les plus vendus.
 */
export const getAnalyticsSummary = async (req: Request, res: Response) => {
  const days = requestedDays(req);
  const since = startOfDay(days).getTime();

  const [visits, orders, users] = await Promise.all([
    loadVisits(),
    selectRows('orders', { order: 'created_at.desc', limit: 2000 }),
    selectRows('app_users', { select: 'id,role,created_at', limit: 2000 }),
  ]);

  const periodVisits = visits.filter((visit) => visitTimestamp(visit) >= since);
  const uniqueVisitors = new Set(periodVisits.map(visitorKey)).size;

  const periodOrders = orders.filter((order) => new Date(String(order.createdAt ?? order.created_at ?? 0)).getTime() >= since);
  const validOrders = periodOrders.filter((order) => order.status !== 'cancelled');
  const paidOrders = validOrders.filter((order) => order.isPaid === true);
  const totalRevenue = paidOrders.reduce((sum, order) => sum + asNumber(order.total), 0);

  const newUsers = users.filter((user) => new Date(String(user.createdAt ?? user.created_at ?? 0)).getTime() >= since).length;

  const viewsByDay = new Map<string, { views: number; visitors: Set<string> }>();
  for (const visit of periodVisits) {
    const key = dayKey(visit.visitedAt ?? visit.visited_at);
    const entry = viewsByDay.get(key) || { views: 0, visitors: new Set<string>() };
    entry.views += 1;
    entry.visitors.add(visitorKey(visit));
    viewsByDay.set(key, entry);
  }

  const revenueByDay = new Map<string, { revenue: number; orders: number }>();
  for (const order of paidOrders) {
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

  const productTotals = new Map<string, { id: string; name: string; image: string; quantity: number; revenue: number }>();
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

  res.status(200).json({
    period: { days, since: new Date(since).toISOString() },
    totalVisits: periodVisits.length,
    uniqueVisitors,
    totalOrders: validOrders.length,
    paidOrders: paidOrders.length,
    totalRevenue: round2(totalRevenue),
    averageOrderValue: validOrders.length ? round2(validOrders.reduce((sum, o) => sum + asNumber(o.total), 0) / validOrders.length) : 0,
    conversionRate: uniqueVisitors > 0 ? round2((validOrders.length / uniqueVisitors) * 100) : 0,
    newUsers,
    graph,
    topProducts,
  });
};

/**
 * GET /api/analytics/realtime
 * Visiteurs uniques sur les 5 dernières minutes.
 */
export const getRealTimeVisitors = async (_req: Request, res: Response) => {
  const visits = await loadVisits();
  const threshold = Date.now() - 5 * 60 * 1000;
  const recent = visits.filter((visit) => visitTimestamp(visit) >= threshold);

  res.status(200).json({
    activeVisitors: new Set(recent.map(visitorKey)).size,
    views: recent.length,
    windowMinutes: 5,
    pages: summarizePages(recent),
  });
};

/**
 * GET /api/analytics/pages?days=30&limit=10
 * Pages les plus consultées.
 */
export const getTopPages = async (req: Request, res: Response) => {
  const days = requestedDays(req, 30);
  const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? 10), 10) || 10, 1), 100);
  const since = startOfDay(days).getTime();

  const visits = (await loadVisits()).filter((visit) => visitTimestamp(visit) >= since);
  res.status(200).json({ period: { days }, pages: summarizePages(visits).slice(0, limit) });
};

const summarizePages = (visits: Record<string, any>[]): { path: string; views: number; visitors: number }[] => {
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
    .sort((a, b) => b.views - a.views);
};
