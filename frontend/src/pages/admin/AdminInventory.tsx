import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight, Boxes, Check, Download, PackageX, RefreshCw, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminPageHeader,
  AdminSearch,
  AdminSelect,
  AdminSortableTh,
  AdminStatCard,
  AdminStatGrid,
  AdminTable,
  AdminTd,
  AdminTh,
  AdminThead,
  AdminToolbar,
  ADMIN_ROW,
  SURFACE,
  adminButtonClass,
  type BadgeTone,
} from '../../components/admin/ui';
import { errorFromException, errorFromResponse, type FriendlyError } from '../../utils/apiError';
import { writeHeaders } from '../../utils/csrf';
import { csvFileName, downloadCsv, nextSort, sortRows, toCsv } from '../../utils/tableTools';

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

const SEVERITY_LABEL: Record<StockAlert['severity'], string> = {
  high: 'Critique',
  medium: 'Moyenne',
  low: 'Faible',
};

/** Couleur réservée à la gravité réelle d'une alerte. */
const SEVERITY_TONE: Record<StockAlert['severity'], BadgeTone> = {
  high: 'danger',
  medium: 'warning',
  low: 'neutral',
};

/**
 * Inventaire — alertes de stock calculées depuis le catalogue réel.
 *
 * La route d'acquittement est un POST (l'ancien écran envoyait un PATCH, donc
 * 404) et le jeton CSRF est fourni. Les stocks se corrigent depuis la fiche
 * produit.
 */
const AdminInventory: React.FC = () => {
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FriendlyError | null>(null);
  const [acknowledged, setAcknowledged] = useState<string[]>([]);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | StockAlert['severity']>('all');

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

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return visible.filter((alert) => {
      const matchesSearch = !term || alert.product.toLowerCase().includes(term);
      const matchesSeverity = severityFilter === 'all' || alert.severity === severityFilter;
      return matchesSearch && matchesSeverity;
    });
  }, [visible, search, severityFilter]);

  // P2-4 (suite) : tri par colonne. Tri local, sur la seule page d'alertes
  // chargée — l'API ne pagine pas cet écran et n'offre pas de tri.
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const handleSort = (column: string) => setSort((current) => nextSort(current, column));

  const rows = useMemo(
    () => (sort ? sortRows(filtered, sort.key, sort.direction) : filtered),
    [filtered, sort],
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
        <AdminPageHeader
          title="Inventaire"
          description="Produits au seuil d’alerte ou en rupture, d’après le stock réel du catalogue."
          actions={
            <>
              <Link to="/admin/products" className={adminButtonClass('secondary')}>
                Catalogue
              </Link>
              <AdminButton
                variant="secondary"
                onClick={() => {
                  // Export de ce qui est à l'écran (filtres + tri compris).
                  const csv = toCsv(rows, [
                    { header: 'Produit', value: (alert) => alert.product },
                    { header: 'État', value: (alert) => (alert.alertType === 'out_of_stock' ? 'Rupture' : 'Stock faible') },
                    { header: 'Stock actuel', value: (alert) => alert.currentStock },
                    { header: 'Seuil', value: (alert) => alert.alertThreshold },
                    { header: 'Gravité', value: (alert) => SEVERITY_LABEL[alert.severity] },
                  ]);
                  downloadCsv(csv, csvFileName('alertes-stock'));
                }}
                disabled={rows.length === 0}
                icon={<Download className="h-4 w-4" aria-hidden="true" />}
              >
                Exporter en CSV
              </AdminButton>
              <AdminButton
                variant="secondary"
                onClick={fetchAlerts}
                icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              >
                Rafraîchir
              </AdminButton>
            </>
          }
        />

        {notice && (
          <div
            role={notice.type === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-3 rounded-[10px] border p-4 text-sm ${
              notice.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            <p className="flex-1 font-medium">{notice.text}</p>
          </div>
        )}

        <AdminStatGrid columns={3}>
          <AdminStatCard
            label="Alertes affichées"
            value={visible.length}
            hint={hidden > 0 ? `${hidden} masquée(s) pour cette session` : 'Toutes les alertes réelles'}
            icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
            tone={visible.length > 0 ? 'warning' : 'neutral'}
          />
          <AdminStatCard
            label="En rupture"
            value={outOfStock}
            hint="Stock à zéro"
            icon={<PackageX className="h-4 w-4" aria-hidden="true" />}
            tone={outOfStock > 0 ? 'danger' : 'neutral'}
          />
          <AdminStatCard
            label="Critiques"
            value={critical}
            hint="Réapprovisionnement prioritaire"
            icon={<Boxes className="h-4 w-4" aria-hidden="true" />}
            tone={critical > 0 ? 'danger' : 'neutral'}
          />
        </AdminStatGrid>

        <AdminToolbar>
          <AdminSearch
            value={search}
            onChange={setSearch}
            placeholder="Rechercher un produit…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher un produit en alerte"
          />
          <AdminSelect
            label="Filtrer par gravité"
            value={severityFilter}
            onChange={(event) => setSeverityFilter(event.target.value as typeof severityFilter)}
          >
            <option value="all">Toutes les gravités</option>
            <option value="high">Critique</option>
            <option value="medium">Moyenne</option>
            <option value="low">Faible</option>
          </AdminSelect>
        </AdminToolbar>

        {error ? (
          <AdminError error={error} onRetry={fetchAlerts} />
        ) : loading ? (
          <AdminLoading label="Chargement des alertes…" />
        ) : filtered.length === 0 ? (
          <AdminCard flush>
            <AdminEmpty
              title={alerts.length === 0 ? 'Aucune alerte de stock' : 'Aucune alerte à afficher'}
              description={
                alerts.length === 0
                  ? 'Tous les produits sont au-dessus de leur seuil d’alerte.'
                  : `${hidden} alerte(s) masquée(s) pour cette session, ou filtrées par la recherche.`
              }
              action={
                <Link to="/admin/products" className={adminButtonClass('primary')}>
                  Mettre à jour le catalogue <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              }
            />
          </AdminCard>
        ) : (
          <>
            <div className="space-y-3 lg:hidden">
              {rows.map((alert) => (
                <div key={alert.id} className={`${SURFACE} p-4`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {alert.image && (
                        <img src={alert.image} alt="" className="h-10 w-10 shrink-0 rounded-[10px] object-cover" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink-950">{alert.product}</p>
                        <p className="text-xs text-ink-400">
                          {alert.alertType === 'out_of_stock' ? 'Rupture de stock' : 'Stock faible'} · seuil{' '}
                          {alert.alertThreshold}
                        </p>
                      </div>
                    </div>
                    <AdminBadge tone={SEVERITY_TONE[alert.severity]}>{SEVERITY_LABEL[alert.severity]}</AdminBadge>
                  </div>
                  <p className="mt-2 text-sm text-ink-700">
                    Stock actuel : <span className="font-bold text-ink-950">{alert.currentStock}</span>
                  </p>
                  <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-ink-100 pt-3">
                    <Link to="/admin/products" className={adminButtonClass('secondary', 'sm')}>
                      Réapprovisionner
                    </Link>
                    <AdminButton
                      size="sm"
                      disabled={busyId === alert.id}
                      onClick={() => acknowledge(alert)}
                      icon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      Vu
                    </AdminButton>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden lg:block">
              <AdminTable aria-label="Alertes de stock">
                <AdminThead>
                  <tr>
                    <AdminSortableTh column="product" sort={sort} onSort={handleSort}>Produit</AdminSortableTh>
                    <AdminSortableTh column="currentStock" sort={sort} onSort={handleSort}>Stock</AdminSortableTh>
                    <AdminSortableTh column="alertThreshold" sort={sort} onSort={handleSort}>Seuil</AdminSortableTh>
                    <AdminSortableTh column="severity" sort={sort} onSort={handleSort}>Gravité</AdminSortableTh>
                    <AdminTh align="right">Actions</AdminTh>
                  </tr>
                </AdminThead>
                <tbody>
                  {rows.map((alert) => (
                    <tr key={alert.id} className={ADMIN_ROW}>
                      <AdminTd>
                        <div className="flex items-center gap-3">
                          {alert.image && (
                            <img src={alert.image} alt="" className="h-10 w-10 rounded-[10px] object-cover" />
                          )}
                          <div>
                            <p className="font-bold text-ink-950">{alert.product}</p>
                            <p className="text-xs text-ink-400">
                              {alert.alertType === 'out_of_stock' ? 'Rupture de stock' : 'Stock faible'}
                            </p>
                          </div>
                        </div>
                      </AdminTd>
                      <AdminTd className="font-semibold text-ink-950">{alert.currentStock}</AdminTd>
                      <AdminTd className="text-ink-500">{alert.alertThreshold}</AdminTd>
                      <AdminTd>
                        <AdminBadge tone={SEVERITY_TONE[alert.severity]}>{SEVERITY_LABEL[alert.severity]}</AdminBadge>
                      </AdminTd>
                      <AdminTd align="right">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Link to="/admin/products" className={adminButtonClass('secondary', 'sm')}>
                            Réapprovisionner
                          </Link>
                          <AdminButton
                            size="sm"
                            disabled={busyId === alert.id}
                            onClick={() => acknowledge(alert)}
                            icon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          >
                            Vu
                          </AdminButton>
                        </div>
                      </AdminTd>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
};

export default AdminInventory;
