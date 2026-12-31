import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Package, ShoppingCart, Undo2, Wallet } from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import { formatOrderReference } from '../../utils/orderReference';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminSectionTitle,
  AdminStatCard,
  AdminStatGrid,
  ADMIN_ROW,
  type BadgeTone,
} from '../../components/admin/ui';

interface DashboardStats {
  totalOrders: number;
  totalRevenue: number;
  totalProducts: number;
  lowStockProducts: number;
  pendingReturns: number;
  recentOrders?: {
    id?: string; _id?: string; orderNumber?: number | null; isDemo?: boolean;
    status: string; createdAt?: string; total: number;
    user?: { firstName?: string; lastName?: string };
  }[];
  inventoryAlerts?: { id?: string; product?: string; name?: string; currentStock?: number }[];
}

const ORDER_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: 'En attente', tone: 'warning' },
  confirmed: { label: 'Confirmée', tone: 'neutral' },
  shipped: { label: 'Expédiée', tone: 'neutral' },
  delivered: { label: 'Livrée', tone: 'success' },
  cancelled: { label: 'Annulée', tone: 'danger' },
};

/**
 * Vue de secours du tableau de bord.
 *
 * ⚠️ Cet écran n'est **pas** monté par le routeur : `/admin` rend
 * `UnifiedDashboard`. Il est conservé comme vue de repli autonome (même
 * contrat `/api/orders/admin/dashboard/stats`).
 *
 * L'ancienne version affichait des progressions inventées (« +12,5 % »,
 * « +8,2 % ») et des emojis : contraire à la règle « aucune donnée inventée ».
 * Les valeurs ci-dessous viennent uniquement de l'API, et l'absence de données
 * est dite explicitement.
 */
const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // La garde d'accès est portée par `ProtectedRoute requireAdmin` ; on ne
    // duplique pas une vérification de localStorage qui peut être périmée.
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/orders/admin/dashboard/stats', {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Les statistiques n’ont pas pu être chargées.');
      }
      setStats(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Les statistiques n’ont pas pu être chargées.');
    } finally {
      setLoading(false);
    }
  };

  const money = (value: unknown) => `${Number(value || 0).toLocaleString('fr-FR')} TND`;

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-900">Tableau de bord</h1>
            <p className="mt-1 text-sm text-gray-500">Vue synthétique des ventes et du stock.</p>
          </div>
          <AdminButton onClick={() => navigate('/admin')} icon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}>
            Tableau de bord complet
          </AdminButton>
        </header>

        {error ? (
          <AdminError error={{ message: error, hint: 'Vérifiez votre session puis réessayez.', retryable: true }} onRetry={fetchDashboardStats} />
        ) : loading ? (
          <AdminLoading label="Chargement des statistiques…" />
        ) : !stats ? (
          <AdminEmpty title="Aucune statistique disponible" description="Aucune commande enregistrée pour le moment." />
        ) : (
          <>
            <AdminStatGrid>
              <AdminStatCard
                label="Commandes"
                value={stats.totalOrders}
                hint="Toutes périodes"
                icon={<ShoppingCart className="h-4 w-4" aria-hidden="true" />}
              />
              <AdminStatCard
                label="Chiffre d’affaires"
                value={money(stats.totalRevenue)}
                hint="Hors commandes annulées"
                icon={<Wallet className="h-4 w-4" aria-hidden="true" />}
              />
              <AdminStatCard
                label="Produits"
                value={stats.totalProducts}
                hint={`${stats.lowStockProducts} sous le seuil d’alerte`}
                tone={stats.lowStockProducts > 0 ? 'warning' : 'neutral'}
                icon={<Package className="h-4 w-4" aria-hidden="true" />}
              />
              <AdminStatCard
                label="Retours en attente"
                value={stats.pendingReturns}
                hint={stats.pendingReturns > 0 ? 'Décision à prendre' : 'Rien à traiter'}
                tone={stats.pendingReturns > 0 ? 'warning' : 'neutral'}
                icon={<Undo2 className="h-4 w-4" aria-hidden="true" />}
              />
            </AdminStatGrid>

            <div className="grid gap-6 lg:grid-cols-3">
              <section className="lg:col-span-2">
                <AdminCard>
                  <AdminSectionTitle
                    title="Dernières commandes"
                    description="Les cinq commandes les plus récentes."
                    actions={
                      <AdminButton size="sm" variant="secondary" onClick={() => navigate('/admin/orders')}>
                        Tout voir
                      </AdminButton>
                    }
                  />
                  {stats.recentOrders?.length ? (
                    <div className="-mx-5 overflow-x-auto sm:-mx-6">
                      <table className="w-full text-left">
                        <tbody>
                          {stats.recentOrders.slice(0, 5).map((order, index) => {
                            const status = ORDER_STATUS[order.status] || { label: order.status, tone: 'neutral' as BadgeTone };
                            return (
                              <tr key={order.id || order._id || index} className={ADMIN_ROW}>
                                <td className="px-5 py-3 sm:px-6">
                                  <p className="text-sm font-bold text-gray-900">
                                    {formatOrderReference(order.orderNumber, order.isDemo)}
                                  </p>
                                  <p className="text-xs text-gray-400">
                                    {order.createdAt
                                      ? new Date(order.createdAt).toLocaleDateString('fr-FR')
                                      : '—'}
                                  </p>
                                </td>
                                <td className="px-5 py-3 text-sm text-gray-600 sm:px-6">
                                  {order.user
                                    ? `${order.user.firstName || ''} ${order.user.lastName || ''}`.trim()
                                    : 'Client'}
                                </td>
                                <td className="px-5 py-3 text-sm font-semibold text-gray-900 sm:px-6">
                                  {money(order.total)}
                                </td>
                                <td className="px-5 py-3 sm:px-6">
                                  <AdminBadge tone={status.tone}>{status.label}</AdminBadge>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <AdminEmpty title="Aucune commande" description="Les ventes apparaîtront ici." />
                  )}
                </AdminCard>
              </section>

              <section>
                <AdminCard>
                  <AdminSectionTitle title="Alertes de stock" icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />} />
                  {stats.inventoryAlerts?.length ? (
                    <ul className="space-y-2">
                      {stats.inventoryAlerts.slice(0, 6).map((alert, index) => (
                        <li
                          key={alert.id || index}
                          className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 px-3 py-2"
                        >
                          <span className="min-w-0 truncate text-sm font-medium text-gray-800">
                            {alert.product || alert.name || 'Produit'}
                          </span>
                          <AdminBadge tone={Number(alert.currentStock) <= 0 ? 'danger' : 'warning'}>
                            {alert.currentStock ?? 0}
                          </AdminBadge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <AdminEmpty title="Aucune alerte" description="Tous les stocks sont au-dessus du seuil." />
                  )}
                  <AdminButton
                    variant="secondary"
                    size="sm"
                    className="mt-4 w-full"
                    onClick={() => navigate('/admin/inventory')}
                  >
                    Gérer l’inventaire
                  </AdminButton>
                </AdminCard>
              </section>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
};

export default AdminDashboard;
