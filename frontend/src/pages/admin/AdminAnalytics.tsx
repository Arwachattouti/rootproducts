import React, { useCallback, useEffect, useState } from 'react';
import { Eye, RefreshCw, ShoppingBag, TrendingUp, Users, Wallet } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import {
  AdminButton,
  AdminPageHeader,
  AdminSectionTitle,
  AdminSelect,
  AdminStatCard,
  AdminStatGrid,
  AdminToolbar,
  SURFACE,
} from '../../components/admin/ui';
import { errorFromException, errorFromResponse, type FriendlyError } from '../../utils/apiError';
import { writeHeaders } from '../../utils/csrf';

interface Analytics {
  totalRevenue: number;
  /** Part réellement encaissée (commandes payées). Exposée depuis P2-3. */
  paidRevenue?: number;
  totalOrders: number;
  averageOrderValue: number;
  conversionRate: number;
  uniqueVisitors: number;
  topProducts: Array<{ name: string; quantity?: number; revenue: number }>;
  revenueByDay: Array<{ date: string; revenue: number; orders?: number }>;
  /** Pages les plus vues : l'API les calculait sans qu'aucun écran ne les affiche. */
  topPages?: Array<{ path: string; views: number; visitors: number }>;
}

/**
 * Analyse et rapports (30 derniers jours).
 *
 * Uniquement les chiffres renvoyés par l'API : aucune progression inventée,
 * aucune estimation. L'absence de données est dite explicitement, et le
 * graphique est en niveaux de gris puisque la couleur est réservée aux statuts.
 */
const AdminAnalytics: React.FC = () => {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FriendlyError | null>(null);
  // Le sélecteur de période n'existait pas : la fenêtre était figée à 30 jours
  // alors que l'API accepte déjà un paramètre `days`.
  const [days, setDays] = useState(30);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/orders/admin/analytics?days=${days}`, {
        credentials: 'include',
        headers: await writeHeaders({ 'Content-Type': 'application/json' }),
      });
      if (!response.ok) {
        setError(await errorFromResponse(response, 'Impossible de calculer les statistiques.'));
        setAnalytics(null);
        return;
      }
      setAnalytics(await response.json());
    } catch (err) {
      setError(errorFromException(err, 'Impossible de calculer les statistiques.'));
      setAnalytics(null);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const chartData = (analytics?.revenueByDay || []).map((day) => ({
    ...day,
    label: new Date(`${day.date}T12:00:00Z`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
  }));
  const hasRevenue = chartData.some((day) => Number(day.revenue) > 0);
  const money = (value: unknown) => `${Number(value || 0).toLocaleString('fr-FR')} TND`;

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader
          title="Analyse"
          description={`Chiffres réels des ${days} derniers jours — aucune estimation, aucune progression inventée.`}
          actions={
            <AdminButton
              variant="secondary"
              onClick={fetchAnalytics}
              icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            >
              Rafraîchir
            </AdminButton>
          }
        />

        {error ? (
          <AdminError error={error} onRetry={fetchAnalytics} />
        ) : loading ? (
          <AdminLoading label="Calcul des statistiques…" />
        ) : !analytics ? (
          <AdminEmpty title="Aucune donnée" description="Aucune commande sur la période." />
        ) : (
          <>
            <AdminStatGrid columns={4}>
              <AdminStatCard
                label="Chiffre d’affaires"
                value={money(analytics.totalRevenue)}
                hint={`${days} derniers jours, hors annulations`}
                icon={<Wallet className="h-4 w-4" aria-hidden="true" />}
              />
              <AdminStatCard
                label="Commandes"
                value={Number(analytics.totalOrders || 0)}
                hint={`Commandes sur ${days} jours`}
                icon={<ShoppingBag className="h-4 w-4" aria-hidden="true" />}
              />
              <AdminStatCard
                label="Panier moyen"
                value={`${Number(analytics.averageOrderValue || 0).toFixed(2)} TND`}
                hint={
                  analytics.paidRevenue === undefined
                    ? 'CA ÷ nombre de commandes'
                    : `Encaissé : ${money(analytics.paidRevenue)}`
                }
                icon={<TrendingUp className="h-4 w-4" aria-hidden="true" />}
              />
              <AdminStatCard
                label="Visiteurs uniques"
                value={Number(analytics.uniqueVisitors || 0)}
                hint={`Conversion ${Number(analytics.conversionRate || 0).toFixed(2)} %`}
                icon={<Users className="h-4 w-4" aria-hidden="true" />}
              />
            </AdminStatGrid>

            {/* 3. Filtre de période */}
            <AdminToolbar>
              <AdminSelect
                label="Choisir la période analysée"
                value={String(days)}
                onChange={(event) => setDays(Number(event.target.value))}
              >
                <option value="7">7 derniers jours</option>
                <option value="30">30 derniers jours</option>
                <option value="90">90 derniers jours</option>
              </AdminSelect>
            </AdminToolbar>

            <div className="grid gap-6 lg:grid-cols-3">
              <section className={`${SURFACE} p-5 sm:p-6 lg:col-span-2`}>
                <AdminSectionTitle
                  title="Chiffre d’affaires quotidien"
                  description={`${days} derniers jours, commandes annulées exclues.`}
                />
                {hasRevenue ? (
                  <div className="h-64" role="img" aria-label="Graphique du chiffre d’affaires quotidien">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="adminRevenue" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#111827" stopOpacity={0.18} />
                            <stop offset="100%" stopColor="#111827" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: '#9ca3af' }}
                          interval="preserveStartEnd"
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} width={45} axisLine={false} tickLine={false} />
                        <Tooltip
                          formatter={(value) => [`${Number(value).toFixed(2)} TND`, 'CA']}
                          labelFormatter={(label) => `Le ${label}`}
                          contentStyle={{
                            borderRadius: 12,
                            border: '1px solid #f3f4f6',
                            boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.08)',
                            fontSize: 12,
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#111827"
                          strokeWidth={2}
                          fill="url(#adminRevenue)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <AdminEmpty
                    title="Aucune vente sur la période"
                    description="Le graphique s’affichera dès la première commande enregistrée."
                  />
                )}
              </section>

              <section className={`${SURFACE} p-5 sm:p-6`}>
                <AdminSectionTitle
                  title="Pages les plus vues"
                  description={`Trafic mesuré sur ${days} jours.`}
                />
                {analytics.topPages?.length ? (
                  <ul className="divide-y divide-gray-50">
                    {analytics.topPages.map((page) => (
                      <li key={page.path} className="flex items-center justify-between gap-3 py-3">
                        <span className="min-w-0 truncate text-sm font-medium text-ink-900">
                          {page.path}
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-ink-500">
                          {page.views} vue{page.views > 1 ? 's' : ''} · {page.visitors} visiteur
                          {page.visitors > 1 ? 's' : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <AdminEmpty
                    title="Aucun trafic enregistré"
                    description="Les pages s’afficheront dès les premières visites suivies."
                  />
                )}
              </section>

              <section className={`${SURFACE} p-5 sm:p-6`}>
                <AdminSectionTitle title="Meilleures ventes" description="Classement par quantités vendues." />
                {analytics.topProducts?.length ? (
                  <ul className="divide-y divide-gray-50">
                    {analytics.topProducts.map((product) => (
                      <li key={product.name} className="flex items-center justify-between gap-3 py-3">
                        <span className="flex min-w-0 items-center gap-2">
                          <Eye className="h-3.5 w-3.5 shrink-0 text-ink-300" aria-hidden="true" />
                          <span className="truncate text-sm font-medium text-ink-900">{product.name}</span>
                        </span>
                        <span className="shrink-0 text-sm font-bold text-ink-950">
                          {Number(product.revenue).toFixed(2)} TND
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <AdminEmpty title="Aucune vente" description="Les produits vendus apparaîtront ici." />
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
};

export default AdminAnalytics;
