import { Request, Response } from 'express';
import { analyticsRealtime, analyticsSummary, analyticsTopPages } from '../services/AnalyticsService';

/**
 * Analyse d'audience et de ventes — API publique du module.
 *
 * P2-3 (audit phase 1) : ce contrôleur et `AdminController.getAdminAnalytics`
 * calculaient séparément les mêmes chiffres, avec deux résultats possibles.
 * Tout le calcul vit désormais dans `services/AnalyticsService.ts`, utilisé
 * par les deux écrans. Les trois routes ci-dessous restent exposées (l'écran
 * Analyse consomme maintenant `pages`, et `summary` sert au suivi de trafic).
 */

const requestedDays = (req: Request, fallback = 30): number => {
  const raw = parseInt(String(req.query.days ?? fallback), 10);
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(Math.max(raw, 1), 365);
};

/**
 * GET /api/analytics/summary?days=30
 * Trafic, commandes, revenu encaissé et produits les plus vendus.
 */
export const getAnalyticsSummary = async (req: Request, res: Response) => {
  const days = requestedDays(req);
  // Ne jamais laisser un échec interne casser l'écran : le service tolère
  // déjà l'absence de la table `visits`.
  const summary = await analyticsSummary(days);
  res.status(200).json(summary);
};

/**
 * GET /api/analytics/realtime
 * Visiteurs uniques sur les 5 dernières minutes.
 */
export const getRealTimeVisitors = async (_req: Request, res: Response) => {
  res.status(200).json(await analyticsRealtime(5));
};

/**
 * GET /api/analytics/pages?days=30&limit=10
 * Pages les plus consultées.
 */
export const getTopPages = async (req: Request, res: Response) => {
  const days = requestedDays(req, 30);
  const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? 10), 10) || 10, 1), 100);
  res.status(200).json({ period: { days }, pages: await analyticsTopPages(days, limit) });
};
