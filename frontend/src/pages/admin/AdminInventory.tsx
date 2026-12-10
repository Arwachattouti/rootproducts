import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight, Check, PackageX, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import { errorFromException, errorFromResponse, type FriendlyError } from '../../utils/apiError';
import { writeHeaders } from '../../utils/csrf';

type AlertType = 'low_stock' | 'out_of_stock';

interface StockAlert {
  id: string;
  productId?: string;
  product: string;
  image?: string;
  currentStock: number;
  alertThreshold: number;
  severity: 'low' | 'medium' | 'high';
  alertType: AlertType;
}

/**
 * Inventaire — alertes de stock calculées depuis le catalogue réel.
 *
 * Deux corrections par rapport à l'écran hérité : la route d'acquittement est
 * un POST (l'écran envoyait un PATCH, donc 404) et le jeton CSRF est fourni.
 * Les stocks se corrigent depuis la fiche produit, vers laquelle chaque ligne
 * renvoie.
 */
const AdminInventory: React.FC = () => {
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FriendlyError | null>(null);
  const [acknowledged, setAcknowledged] = useState<string[]>([]);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/orders/admin/inventory/alerts', {
        credentials: 'include',
        headers: await writeHeaders({ 'Content-Type': 'application/json' }),
      });
      if (!response.ok) {
        setError(await errorFromResponse(response, 'Impossible de charger les alertes de stock.'));
        setAlerts([]);
        return;
      }
      const body = await response.json();
      setAlerts(Array.isArray(body?.alerts) ? body.alerts : []);
    } catch (err) {
      setError(errorFromException(err, 'Impossible de charger les alertes de stock.'));
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const visible = useMemo(
    () => alerts.filter((alert) => !acknowledged.includes(String(alert.productId || alert.id))),
    [alerts, acknowledged],
  );
  const hidden = alerts.length - visible.length;
  const outOfStock = visible.filter((alert) => alert.alertType === 'out_of_stock').length;
  const critical = visible.filter((alert) => alert.severity === 'high').length;

  const acknowledge = async (alert: StockAlert) => {
    setBusyId(alert.id);
    try {
      const response = await fetch(`/api/orders/admin/inventory/alerts/${alert.id}/acknowledge`, {
        method: 'POST',
        credentials: 'include',
        headers: await writeHeaders(),
      });
      if (!response.ok) {
        const friendly = await errorFromResponse(response, 'L’alerte n’a pas pu être marquée comme vue.');
        setNotice({ type: 'error', text: friendly.message });
        return;
      }
      setAcknowledged((current) => [...current, String(alert.productId || alert.id)]);
      setNotice({
        type: 'ok',
        text: 'Alerte masquée pour cette session : elle réapparaîtra tant que le stock n’est pas réapprovisionné.',
      });
    } catch (err) {
      setNotice({ type: 'error', text: errorFromException(err).message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-seasons text-3xl text-[#4B2E05]">Inventaire</h1>
            <p className="text-sm text-[#4B2E05]/60 mt-1">
              Produits au seuil d’alerte ou en rupture, d’après le stock réel du catalogue.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAlerts}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#4B2E05]/20 text-[#4B2E05] text-sm font-seasons hover:border-[#357A32] transition-colors"
          >
            <RefreshCw className="h-4 w-4" /> Rafraîchir
          </button>
        </header>

        {notice && (
          <div
            role={notice.type === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border p-4 text-sm font-seasons text-[#4B2E05] ${
              notice.type === 'error' ? 'bg-red-50 border-red-200' : 'bg-[#357A32]/10 border-[#357A32]/30'
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: 'Alertes affichées', value: visible.length, icon: AlertTriangle },
            { label: 'En rupture', value: outOfStock, icon: PackageX },
            { label: 'Critiques', value: critical, icon: AlertTriangle },
          ].map((card) => (
            <div key={card.label} className="bg-white border border-[#4B2E05]/10 rounded-2xl p-5 flex items-center gap-4">
              <card.icon className="h-6 w-6 text-[#357A32]" aria-hidden="true" />
              <div>
                <p className="text-xs uppercase tracking-wider text-[#4B2E05]/50">{card.label}</p>
                <p className="font-seasons text-2xl text-[#4B2E05]">{card.value}</p>
              </div>
            </div>
          ))}
        </div>

        {error ? (
          <AdminError error={error} onRetry={fetchAlerts} />
        ) : loading ? (
          <AdminLoading label="Chargement des alertes…" />
        ) : visible.length === 0 ? (
          <div className="bg-white border border-[#4B2E05]/10 rounded-2xl">
            <AdminEmpty
              title={alerts.length === 0 ? 'Aucune alerte de stock' : 'Toutes les alertes ont été vues'}
              description={
                alerts.length === 0
                  ? 'Tous les produits sont au-dessus de leur seuil d’alerte.'
                  : `${hidden} alerte(s) masquée(s) pour cette session. Elles réapparaîtront au prochain chargement tant que le stock n’est pas corrigé.`
              }
              action={
                <Link
                  to="/admin/products"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons transition-colors"
                >
                  Mettre à jour le catalogue <ArrowUpRight className="h-4 w-4" />
                </Link>
              }
            />
          </div>
        ) : (
          <div className="bg-white border border-[#4B2E05]/10 rounded-2xl overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#F5F2EA] text-[#4B2E05]/70 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Produit</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Seuil</th>
                  <th className="px-4 py-3">Gravité</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4B2E05]/10">
                {visible.map((alert) => (
                  <tr key={alert.id}>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        {alert.image && (
                          <img src={alert.image} alt="" className="h-10 w-10 rounded-lg object-cover border border-[#4B2E05]/10" />
                        )}
                        <div>
                          <p className="font-seasons text-[#4B2E05]">{alert.product}</p>
                          <p className="text-xs text-[#4B2E05]/45">
                            {alert.alertType === 'out_of_stock' ? 'Rupture de stock' : 'Stock faible'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-[#4B2E05]/75">{alert.currentStock}</td>
                    <td className="px-4 py-4 text-sm text-[#4B2E05]/75">{alert.alertThreshold}</td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex text-xs font-semibold px-2.5 py-1 rounded-full ${
                          alert.severity === 'high'
                            ? 'bg-red-100 text-red-700'
                            : alert.severity === 'medium'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-[#F5F2EA] text-[#4B2E05]'
                        }`}
                      >
                        {alert.severity === 'high' ? 'Critique' : alert.severity === 'medium' ? 'Moyenne' : 'Faible'}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Link
                          to="/admin/products"
                          className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg border border-[#4B2E05]/20 hover:border-[#357A32] text-[#4B2E05] transition-colors"
                        >
                          Réapprovisionner
                        </Link>
                        <button
                          type="button"
                          disabled={busyId === alert.id}
                          onClick={() => acknowledge(alert)}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg bg-[#357A32] text-white hover:bg-[#4B2E05] disabled:opacity-50 transition-colors"
                        >
                          <Check className="h-3.5 w-3.5" /> Vu
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
};

export default AdminInventory;
