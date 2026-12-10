import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import { errorFromException, errorFromResponse, type FriendlyError } from '../../utils/apiError';
import { writeHeaders } from '../../utils/csrf';

interface Analytics {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  conversionRate: number;
  uniqueVisitors: number;
  topProducts: Array<{ name: string; quantity?: number; revenue: number }>;
  revenueByDay: Array<{ date: string; revenue: number; orders?: number }>;
}

/**
 * Analyse et rapports (30 derniers jours).
 *
 * Les anciens indicateurs affichaient des progressions inventées (« ↑ 12,5 %
 * vs last month ») et un graphique vide. On affiche désormais uniquement les
 * chiffres renvoyés par l'API et un vrai graphique du chiffre d'affaires
 * quotidien ; l'absence de données est dite explicitement.
 */
const AdminAnalytics: React.FC = () => {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FriendlyError | null>(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/orders/admin/analytics?days=30', {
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
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const chartData = (analytics?.revenueByDay || []).map((day) => ({
    ...day,
    label: new Date(`${day.date}T12:00:00Z`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
  }));
  const hasRevenue = chartData.some((day) => Number(day.revenue) > 0);

  return (
    <AdminShell>
      <div className="space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-seasons text-3xl text-[#4B2E05]">Analyse</h1>
            <p className="text-sm text-[#4B2E05]/60 mt-1">
              Chiffres réels des 30 derniers jours — aucune estimation, aucune progression inventée.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAnalytics}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#4B2E05]/20 text-[#4B2E05] text-sm font-seasons hover:border-[#357A32] transition-colors"
          >
            <RefreshCw className="h-4 w-4" /> Rafraîchir
          </button>
        </header>

        {error ? (
          <AdminError error={error} onRetry={fetchAnalytics} />
        ) : loading ? (
          <AdminLoading label="Calcul des statistiques…" />
        ) : !analytics ? (
          <AdminEmpty title="Aucune donnée" description="Aucune commande sur la période." />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              {[
                { label: 'Chiffre d’affaires', value: `${Number(analytics.totalRevenue || 0).toLocaleString('fr-FR')} TND` },
                { label: 'Commandes', value: analytics.totalOrders },
                { label: 'Panier moyen', value: `${Number(analytics.averageOrderValue || 0).toFixed(2)} TND` },
                { label: 'Visiteurs uniques', value: analytics.uniqueVisitors },
                { label: 'Conversion', value: `${Number(analytics.conversionRate || 0).toFixed(2)} %` },
              ].map((card) => (
                <div key={card.label} className="bg-white border border-[#4B2E05]/10 rounded-2xl p-5">
                  <p className="text-xs uppercase tracking-wider text-[#4B2E05]/50">{card.label}</p>
                  <p className="font-seasons text-2xl text-[#4B2E05] mt-1">{card.value}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 bg-white border border-[#4B2E05]/10 rounded-2xl p-6">
                <h2 className="font-seasons text-xl text-[#4B2E05] mb-4">Chiffre d’affaires quotidien</h2>
                {hasRevenue ? (
                  <div className="h-64" role="img" aria-label="Graphique du chiffre d’affaires quotidien">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#4B2E0510" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                        <YAxis tick={{ fontSize: 11 }} width={45} />
                        <Tooltip
                          formatter={(value: number) => [`${Number(value).toFixed(2)} TND`, 'CA']}
                          labelFormatter={(label) => `Le ${label}`}
                        />
                        <Area type="monotone" dataKey="revenue" stroke="#357A32" fill="#357A3222" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <AdminEmpty
                    title="Aucune vente sur la période"
                    description="Le graphique s’affichera dès la première commande enregistrée."
                  />
                )}
              </div>

              <div className="bg-white border border-[#4B2E05]/10 rounded-2xl p-6">
                <h2 className="font-seasons text-xl text-[#4B2E05] mb-4">Meilleures ventes</h2>
                {analytics.topProducts?.length ? (
                  <ul className="divide-y divide-[#4B2E05]/10">
                    {analytics.topProducts.map((product) => (
                      <li key={product.name} className="flex items-center justify-between gap-3 py-3">
                        <span className="font-seasons text-sm text-[#4B2E05]">{product.name}</span>
                        <span className="text-sm font-semibold text-[#357A32] whitespace-nowrap">
                          {Number(product.revenue).toFixed(2)} TND
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <AdminEmpty title="Aucune vente" description="Les produits vendus apparaîtront ici." />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
};

export default AdminAnalytics;
