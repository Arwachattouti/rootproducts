import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Copy,
  Download,
  ExternalLink,
  Eye,
  Receipt,
  RefreshCw,
  Search,
  ShoppingCart,
  X,
} from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminField,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminSearch,
  AdminSelect,
  AdminStatCard,
  AdminStatGrid,
  AdminTable,
  AdminTd,
  AdminSortableTh,
  AdminTh,
  AdminThead,
  AdminToolbar,
  ADMIN_ICON_BUTTON,
  ADMIN_ROW,
  SURFACE,
  adminButtonClass,
  type BadgeTone,
} from '../../components/admin/ui';
import { errorFromException, errorFromResponse, type FriendlyError } from '../../utils/apiError';
import { writeHeaders } from '../../utils/csrf';
import { csvFileName, downloadCsv, nextSort, sortRows, toCsv } from '../../utils/tableTools';

type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

/** Ligne de `order_status_history` (P2-5). */
interface StatusHistoryEntry {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedBy: string;
  note?: string | null;
  createdAt: string;
}

interface AdminOrder {
  _id?: string;
  id?: string;
  userId?: string;
  status: OrderStatus;
  total: number;
  isPaid?: boolean;
  createdAt?: string;
  trackingNumber?: string | null;
  user?: { firstName?: string; lastName?: string; email?: string } | null;
  items?: Array<{ name?: string; quantity?: number; price?: number }>;
  // P2-6 : le téléphone, l'adresse et le mode de paiement existent en base
  // (et sont renvoyés par l'API) mais la modale ne les affichait pas.
  customerPhone?: string | null;
  customerName?: string | null;
  paymentMethod?: string | null;
  shippingAddress?: {
    street?: string;
    city?: string;
    postalCode?: string;
    governorate?: string;
    country?: string;
    phone?: string;
    recipientName?: string;
  } | null;
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  shipped: 'Expédiée',
  delivered: 'Livrée',
  cancelled: 'Annulée',
};

/** Couleur réservée aux statuts : ambre en attente, vert livré, rouge annulé. */
const STATUS_TONE: Record<OrderStatus, BadgeTone> = {
  pending: 'warning',
  confirmed: 'neutral',
  shipped: 'neutral',
  delivered: 'success',
  cancelled: 'danger',
};

/** Transitions proposées : on ne « rétrograde » pas une commande livrée. */
const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

const orderId = (order: AdminOrder) => order.id || order._id || '';
const money = (value: unknown) => `${Number(value || 0).toFixed(3)} TND`;
const date = (value?: string) =>
  value ? new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

const AdminOrders: React.FC = () => {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FriendlyError | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'all' | OrderStatus>('all');
  // Le terme peut venir de la recherche globale de l'en-tête (`?q=`).
  const [searchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') || '');
  const [search, setSearch] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  // Détail en modale : plus de navigation hors de l'écran pour consulter une commande.
  const [detail, setDetail] = useState<AdminOrder | null>(null);
  // P2-4 : tri par colonne sur la page affichée. Le tri serveur n'est pas
  // proposé ici : la pagination porte déjà sur le résultat filtré, et un tri
  // local garde la manipulation instantanée sans nouvelle requête.
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  // P2-5 : journal des statuts, chargé à l'ouverture du détail.
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  // P2-5 (suite) : actions groupées. La sélection ne survit pas à un changement
  // de page ni de filtre — on ne peut jamais agir « à l'aveugle » sur des
  // commandes qui ne sont plus affichées.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkPending, setBulkPending] = useState(false);
  const handleSort = (column: string) => setSort((current) => nextSort(current, column));

  const visibleOrders = useMemo(() => {
    if (!sort) return orders;
    if (sort.key === 'customer') {
      const rows = orders.map((order) => ({
        ...order,
        customerName: order.user
          ? `${order.user.firstName || ''} ${order.user.lastName || ''}`.trim()
          : '',
      }));
      return sortRows(rows, 'customerName', sort.direction);
    }
    return sortRows(orders, sort.key, sort.direction);
  }, [orders, sort]);

  // P2-4 : export CSV de la page affichée (filtres serveur et tri compris).
  const exportOrders = () => {
    const csv = toCsv(visibleOrders, [
      { header: 'Référence', value: (order) => orderId(order) },
      { header: 'Date', value: (order) => (order.createdAt ? new Date(order.createdAt).toLocaleDateString('fr-FR') : '') },
      { header: 'Client', value: (order) => (order.user ? `${order.user.firstName || ''} ${order.user.lastName || ''}`.trim() : '') },
      { header: 'Email', value: (order) => order.user?.email || '' },
      { header: 'Téléphone', value: (order) => order.customerPhone || order.shippingAddress?.phone || '' },
      { header: 'Ville', value: (order) => order.shippingAddress?.city || '' },
      { header: 'Gouvernorat', value: (order) => order.shippingAddress?.governorate || '' },
      { header: 'Articles', value: (order) => units(order) },
      { header: 'Total (TND)', value: (order) => Number(order.total || 0).toFixed(3) },
      { header: 'Paiement', value: (order) => (order.isPaid ? 'Payée' : 'À encaisser') },
      { header: 'Statut', value: (order) => STATUS_LABEL[order.status] || order.status },
      { header: 'Suivi', value: (order) => order.trackingNumber || '' },
    ]);
    downloadCsv(csv, csvFileName('commandes'));
  };

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (status !== 'all') params.set('status', status);
    if (search.trim()) params.set('search', search.trim());
    return params.toString();
  }, [page, search, status]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/orders?${query}`, {
        credentials: 'include',
        headers: await writeHeaders({ 'Content-Type': 'application/json' }),
      });
      if (!response.ok) {
        setError(await errorFromResponse(response, 'Impossible de charger les commandes.'));
        setOrders([]);
        return;
      }
      const body = await response.json();
      const rows: AdminOrder[] = Array.isArray(body) ? body : body?.data || body?.orders || [];
      setOrders(rows);
      setPagination({
        page: body?.pagination?.page ?? page,
        pages: body?.pagination?.pages ?? 1,
        total: body?.pagination?.total ?? rows.length,
      });
    } catch (err) {
      setError(errorFromException(err, 'Impossible de charger les commandes.'));
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [query, page]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Changement de filtre → retour à la première page.
  useEffect(() => {
    setPage(1);
  }, [status]);

  // Recherche « au repos » : on n'interroge le serveur qu'après 350 ms sans frappe.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    setSelected(new Set());
  }, [page, status, search]);

  const toggleSelected = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllOnPage = () => {
    setSelected((current) => {
      const ids = visibleOrders.map(orderId).filter(Boolean);
      const allSelected = ids.length > 0 && ids.every((id) => current.has(id));
      return allSelected ? new Set() : new Set(ids);
    });
  };

  /**
   * Transition groupée : chaque commande est traitée séparément côté serveur
   * (mêmes règles de transition, même journal). On rapporte honnêtement
   * combien ont réussi et combien ont été refusées, sans masquer les échecs.
   */
  const bulkChangeStatus = async (next: OrderStatus) => {
    const ids = [...selected];
    if (ids.length === 0) return;
    setBulkPending(true);
    let updated = 0;
    const failures: string[] = [];
    for (const id of ids) {
      try {
        const response = await fetch(`/api/orders/${id}/status`, {
          method: 'PUT',
          credentials: 'include',
          headers: await writeHeaders(),
          body: JSON.stringify({ status: next }),
        });
        if (response.ok) updated += 1;
        else failures.push(id.slice(0, 8).toUpperCase());
      } catch {
        failures.push(id.slice(0, 8).toUpperCase());
      }
    }
    if (updated > 0) {
      const done = new Set(ids.filter((id) => !failures.includes(id.slice(0, 8).toUpperCase())));
      setOrders((current) =>
        current.map((row) => (done.has(orderId(row)) ? { ...row, status: next } : row)),
      );
    }
    setNotice({
      type: failures.length === 0 ? 'ok' : 'error',
      text:
        failures.length === 0
          ? `${updated} commande${updated > 1 ? 's' : ''} passée${updated > 1 ? 's' : ''} en « ${STATUS_LABEL[next]} ».`
          : `${updated} mise${updated > 1 ? 's' : ''} à jour, ${failures.length} refusée${failures.length > 1 ? 's' : ''} (${failures.join(', ')}).`,
    });
    setSelected(new Set());
    setBulkPending(false);
  };

  const changeStatus = async (order: AdminOrder, next: OrderStatus) => {
    const id = order.id || order._id;
    if (!id) return;
    setPendingId(id);
    try {
      const response = await fetch(`/api/orders/${id}/status`, {
        method: 'PUT',
        credentials: 'include',
        headers: await writeHeaders(),
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) {
        const friendly = await errorFromResponse(response, 'Le statut n’a pas pu être modifié.');
        setNotice({ type: 'error', text: friendly.message });
        return;
      }
      setOrders((current) =>
        current.map((row) => ((row.id || row._id) === id ? { ...row, status: next } : row)),
      );
      setDetail((current) => (current && (current.id || current._id) === id ? { ...current, status: next } : current));
      setNotice({ type: 'ok', text: `Commande passée en « ${STATUS_LABEL[next]} ».` });
    } catch (err) {
      setNotice({ type: 'error', text: errorFromException(err).message });
    } finally {
      setPendingId(null);
    }
  };

  const loadHistory = useCallback(async (id: string) => {
    setHistoryLoading(true);
    try {
      const response = await fetch(`/api/orders/${id}/history`, {
        credentials: 'include',
        headers: await writeHeaders(),
      });
      if (!response.ok) {
        setHistory([]);
        return;
      }
      const payload = await response.json();
      setHistory(Array.isArray(payload?.data) ? payload.data : []);
    } catch {
      // L'historique est une information secondaire : son absence ne casse pas
      // la modale, on affiche simplement « aucun mouvement enregistré ».
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const openDetail = (order: AdminOrder) => {
    setDetail(order);
    setHistory([]);
    const id = order.id || order._id;
    if (id) loadHistory(id);
  };

  // Après un changement de statut, le journal doit refléter le mouvement.
  useEffect(() => {
    const id = detail?.id || detail?._id;
    if (id && pendingId === null) loadHistory(id);
  }, [detail, pendingId, loadHistory]);

  const units = (order: AdminOrder) =>
    (order.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  /* ── Statistiques : calculées depuis les données réellement chargées ── */
  const pendingCount = orders.filter((order) => order.status === 'pending').length;
  const paidTotal = orders.filter((order) => order.isPaid).reduce((sum, order) => sum + Number(order.total || 0), 0);
  const pageRevenue = orders
    .filter((order) => order.status !== 'cancelled')
    .reduce((sum, order) => sum + Number(order.total || 0), 0);

  const statusActions = (order: AdminOrder) => {
    const id = orderId(order);
    return (
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => openDetail(order)} className={ADMIN_ICON_BUTTON} aria-label="Voir le détail">
          <Eye className="h-4 w-4" aria-hidden="true" />
        </button>
        {NEXT_STATUS[order.status]?.map((next) => (
          <AdminButton
            key={next}
            size="sm"
            variant={next === 'cancelled' ? 'danger' : 'primary'}
            disabled={pendingId === id}
            onClick={() => changeStatus(order, next)}
          >
            {next === 'cancelled' ? 'Annuler' : STATUS_LABEL[next]}
          </AdminButton>
        ))}
        {id && (
          <a
            href={`/api/orders/${id}/invoice`}
            target="_blank"
            rel="noreferrer"
            className={adminButtonClass('secondary', 'sm')}
            title="Télécharger la facture (si elle a été générée)"
          >
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" /> Facture
          </a>
        )}
      </div>
    );
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* 1. Titre, description, action principale */}
        <AdminPageHeader
          title="Commandes"
          description="Suivi des commandes, du paiement et des expéditions."
          actions={
            <>
              <AdminButton
                variant="secondary"
                onClick={exportOrders}
                icon={<Download className="h-4 w-4" aria-hidden="true" />}
                disabled={visibleOrders.length === 0}
              >
                Exporter en CSV
              </AdminButton>
              <AdminButton
                variant="secondary"
                onClick={fetchOrders}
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
            <button type="button" onClick={() => setNotice(null)} aria-label="Fermer" className="opacity-60 hover:opacity-100">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* 2. Cartes de statistiques — chiffres de la page courante */}
        <AdminStatGrid>
          <AdminStatCard
            label="Commandes"
            value={pagination.total}
            hint="Toutes périodes confondues"
            icon={<ShoppingCart className="h-4 w-4" aria-hidden="true" />}
          />
          <AdminStatCard
            label="En attente"
            value={pendingCount}
            hint={pendingCount > 0 ? 'À confirmer' : 'Rien à traiter'}
            tone={pendingCount > 0 ? 'warning' : 'neutral'}
          />
          <AdminStatCard label="Montant de la page" value={money(pageRevenue)} hint="Hors commandes annulées" />
          <AdminStatCard label="Encaissé (page)" value={money(paidTotal)} hint="Commandes marquées payées" />
        </AdminStatGrid>

        {/* 3. Recherche et filtres */}
        <AdminToolbar>
          <AdminSearch
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Client, e-mail ou référence…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher une commande"
          />
          <AdminSelect
            label="Filtrer par statut"
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
          >
            <option value="all">Tous les statuts</option>
            {(Object.keys(STATUS_LABEL) as OrderStatus[]).map((value) => (
              <option key={value} value={value}>
                {STATUS_LABEL[value]}
              </option>
            ))}
          </AdminSelect>
        </AdminToolbar>

        {/* 4. Contenu : tableau sur grand écran, cartes sur téléphone */}
        {error ? (
          <AdminError error={error} onRetry={fetchOrders} />
        ) : loading ? (
          <AdminLoading label="Chargement des commandes…" />
        ) : orders.length === 0 ? (
          <AdminCard flush>
            <AdminEmpty
              title={search || status !== 'all' ? 'Aucune commande ne correspond' : 'Aucune commande pour le moment'}
              description={
                search || status !== 'all'
                  ? 'Modifiez le statut ou effacez la recherche pour voir les autres commandes.'
                  : 'Les commandes passées sur la boutique apparaîtront ici dès la première vente.'
              }
            />
          </AdminCard>
        ) : (
          <>
            {/* P2-5 (suite) : actions groupées sur la sélection. */}
            {selected.size > 0 && (
              <div
                role="region"
                aria-label="Actions groupées"
                className={`${SURFACE} flex flex-wrap items-center gap-3 p-4`}
              >
                <p className="text-sm font-semibold text-ink-900">
                  {selected.size} commande{selected.size > 1 ? 's' : ''} sélectionnée
                  {selected.size > 1 ? 's' : ''}
                </p>
                <AdminButton
                  size="sm"
                  variant="secondary"
                  disabled={bulkPending}
                  onClick={() => bulkChangeStatus('confirmed')}
                >
                  Marquer confirmées
                </AdminButton>
                <AdminButton
                  size="sm"
                  variant="secondary"
                  disabled={bulkPending}
                  onClick={() => bulkChangeStatus('shipped')}
                >
                  Marquer expédiées
                </AdminButton>
                <AdminButton
                  size="sm"
                  variant="danger"
                  disabled={bulkPending}
                  onClick={() => bulkChangeStatus('cancelled')}
                >
                  Annuler
                </AdminButton>
                <button
                  type="button"
                  className="ml-auto text-xs font-semibold text-ink-500 underline"
                  onClick={() => setSelected(new Set())}
                >
                  Vider la sélection
                </button>
                <p className="w-full text-xs text-ink-400">
                  Chaque commande est vérifiée séparément : une transition impossible
                  est refusée et signalée, les autres sont appliquées.
                </p>
              </div>
            )}

            {/* Mobile */}
            <div className="space-y-3 lg:hidden">
              {visibleOrders.map((order) => {
                const id = orderId(order);
                return (
                  <div key={id} className={`${SURFACE} p-4`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink-950">{id.slice(0, 8).toUpperCase()}</p>
                        <p className="text-xs text-ink-400">{date(order.createdAt)}</p>
                      </div>
                      <AdminBadge tone={STATUS_TONE[order.status]} dot>
                        {STATUS_LABEL[order.status] || order.status}
                      </AdminBadge>
                    </div>
                    <div className="mt-3 space-y-1 text-sm">
                      <p className="font-semibold text-ink-900">
                        {order.user ? `${order.user.firstName || ''} ${order.user.lastName || ''}`.trim() : 'Compte supprimé'}
                      </p>
                      <p className="truncate text-xs text-ink-400">{order.user?.email}</p>
                      <p className="text-xs text-ink-500">
                        {units(order)} article{units(order) > 1 ? 's' : ''} · {money(order.total)}
                        {order.isPaid ? ' · payée' : ' · à encaisser'}
                      </p>
                    </div>
                    <div className="mt-3 flex justify-end border-t border-ink-100 pt-3">{statusActions(order)}</div>
                  </div>
                );
              })}
            </div>

            {/* Desktop */}
            <div className="hidden lg:block">
              <AdminTable aria-label="Liste des commandes">
                <AdminThead>
                  <tr>
                    <AdminTh className="w-10">
                      <input
                        type="checkbox"
                        aria-label="Sélectionner toutes les commandes de la page"
                        checked={
                          visibleOrders.length > 0 &&
                          visibleOrders.every((order) => selected.has(orderId(order)))
                        }
                        onChange={toggleAllOnPage}
                      />
                    </AdminTh>
                    <AdminSortableTh column="id" sort={sort} onSort={handleSort}>Référence</AdminSortableTh>
                    <AdminSortableTh column="customer" sort={sort} onSort={handleSort}>Client</AdminSortableTh>
                    <AdminSortableTh column="items" sort={sort} onSort={handleSort}>Articles</AdminSortableTh>
                    <AdminSortableTh column="total" sort={sort} onSort={handleSort} align="right">Total</AdminSortableTh>
                    <AdminSortableTh column="status" sort={sort} onSort={handleSort}>Statut</AdminSortableTh>
                    <AdminTh align="right">Actions</AdminTh>
                  </tr>
                </AdminThead>
                <tbody>
                  {visibleOrders.map((order) => {
                    const id = orderId(order);
                    return (
                      <tr key={id} className={ADMIN_ROW}>
                        <AdminTd>
                          <input
                            type="checkbox"
                            aria-label={`Sélectionner la commande ${id.slice(0, 8).toUpperCase()}`}
                            checked={selected.has(id)}
                            onChange={() => toggleSelected(id)}
                          />
                        </AdminTd>
                        <AdminTd>
                          <p className="font-bold text-ink-950">{id.slice(0, 8).toUpperCase()}</p>
                          <p className="text-xs text-ink-400">{date(order.createdAt)}</p>
                        </AdminTd>
                        <AdminTd>
                          {order.user ? (
                            <>
                              <p className="font-semibold text-ink-900">
                                {order.user.firstName} {order.user.lastName}
                              </p>
                              <p className="text-xs text-ink-400">{order.user.email}</p>
                            </>
                          ) : (
                            <span className="text-ink-400">Compte supprimé</span>
                          )}
                        </AdminTd>
                        <AdminTd className="text-ink-500">
                          {units(order)} article{units(order) > 1 ? 's' : ''}
                        </AdminTd>
                        <AdminTd>
                          <span className="font-bold text-ink-950">{money(order.total)}</span>
                          <span className="block text-xs text-ink-400">{order.isPaid ? 'Payée' : 'À encaisser'}</span>
                        </AdminTd>
                        <AdminTd>
                          <AdminBadge tone={STATUS_TONE[order.status]} dot>
                            {STATUS_LABEL[order.status] || order.status}
                          </AdminBadge>
                        </AdminTd>
                        <AdminTd align="right">{statusActions(order)}</AdminTd>
                      </tr>
                    );
                  })}
                </tbody>
              </AdminTable>
            </div>
          </>
        )}

        {/* 5. Pagination */}
        {!error && !loading && pagination.pages > 1 && (
          <AdminPagination page={pagination.page} pages={pagination.pages} onPage={setPage} />
        )}
      </div>

      {/* 5. Détail en modale */}
      <AdminOrderDetail
        order={detail}
        history={history}
        historyLoading={historyLoading}
        onClose={() => setDetail(null)}
        onStatus={changeStatus}
        pendingId={pendingId}
      />
    </AdminShell>
  );
};

/**
 * P2-6 : « Copier l'adresse » pour préparer un colis sans recopier à la main.
 *
 * `navigator.clipboard` n'existe qu'en contexte sécurisé et peut être refusé :
 * l'échec est affiché, jamais silencieux, et le texte reste sélectionnable à
 * l'écran. Aucun repli `document.execCommand` (obsolète).
 */
const CopyAddressButton: React.FC<{ order: AdminOrder }> = ({ order }) => {
  const [state, setState] = useState<'idle' | 'ok' | 'error'>('idle');

  const copy = async () => {
    const address = order.shippingAddress;
    const lines = [
      order.customerName || address?.recipientName || '',
      address?.street || '',
      [address?.postalCode, address?.city].filter(Boolean).join(' '),
      address?.governorate || '',
      address?.country || '',
      order.customerPhone || address?.phone || '',
    ]
      .map((line) => String(line).trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setState('error');
      return;
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setState('ok');
    } catch {
      setState('error');
    }
  };

  return (
    <span className="inline-flex items-center gap-2">
      <AdminButton size="sm" variant="secondary" onClick={copy} icon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}>
        Copier l’adresse
      </AdminButton>
      {state === 'ok' && <span role="status" className="text-xs text-ink-500">Adresse copiée.</span>}
      {state === 'error' && (
        <span role="alert" className="text-xs text-rose-700">
          Copie impossible : sélectionnez le texte à la main.
        </span>
      )}
    </span>
  );
};

/** Modale de détail : utilise le composant commun comme tous les autres écrans. */
const AdminOrderDetail: React.FC<{
  order: AdminOrder | null;
  history: StatusHistoryEntry[];
  historyLoading: boolean;
  onClose: () => void;
  onStatus: (order: AdminOrder, next: OrderStatus) => void;
  pendingId: string | null;
}> = ({ order, history, historyLoading, onClose, onStatus, pendingId }) => (
  <AdminModal
    open={Boolean(order)}
    onClose={onClose}
    size="md"
    title={`Commande ${(order?.id || order?._id || '').slice(0, 8).toUpperCase()}`}
    description={date(order?.createdAt)}
    footer={
      order ? (
        <>
          {NEXT_STATUS[order.status]?.map((next) => (
            <AdminButton
              key={next}
              size="sm"
              variant={next === 'cancelled' ? 'danger' : 'primary'}
              disabled={pendingId === (order.id || order._id)}
              onClick={() => onStatus(order, next)}
            >
              {next === 'cancelled' ? 'Annuler la commande' : `Marquer ${STATUS_LABEL[next].toLowerCase()}`}
            </AdminButton>
          ))}
          <Link to={`/commande/${order.id || order._id}`} className={adminButtonClass('secondary', 'sm')}>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Page client
          </Link>
        </>
      ) : null
    }
  >
    {order && (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AdminField label="Client">
            <p className="text-sm font-semibold text-ink-900">
              {order.user ? `${order.user.firstName || ''} ${order.user.lastName || ''}`.trim() : 'Compte supprimé'}
            </p>
            <p className="text-xs text-ink-400">{order.user?.email || '—'}</p>
          </AdminField>
          <AdminField label="Statut">
            <AdminBadge tone={STATUS_TONE[order.status]} dot>
              {STATUS_LABEL[order.status] || order.status}
            </AdminBadge>
          </AdminField>
          <AdminField label="Montant">
            <p className="text-sm font-semibold text-ink-950">{money(order.total)}</p>
            <p className="text-xs text-ink-400">{order.isPaid ? 'Payée' : 'À encaisser'}</p>
          </AdminField>
          <AdminField label="Suivi">
            <p className="text-sm font-semibold text-ink-900">{order.trackingNumber || '—'}</p>
          </AdminField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AdminField label="Téléphone du destinataire">
            <p className="text-sm font-semibold text-ink-900">
              {order.customerPhone || order.shippingAddress?.phone || 'Non renseigné'}
            </p>
          </AdminField>
          <AdminField label="Paiement">
            <p className="text-sm font-semibold text-ink-900">
              {order.paymentMethod === 'paymee' ? 'En ligne (Paymee)' : 'À la livraison'}
            </p>
          </AdminField>
          <AdminField label="Adresse de livraison" className="sm:col-span-2">
            <div className="mb-2">
              <CopyAddressButton order={order} />
            </div>
            {order.shippingAddress &&
            (order.shippingAddress.street || order.shippingAddress.city) ? (
              <p className="text-sm text-ink-800">
                {order.customerName || order.shippingAddress.recipientName || ''}
                {order.customerName || order.shippingAddress.recipientName ? <br /> : null}
                {order.shippingAddress.street || ''}
                {order.shippingAddress.street ? <br /> : null}
                {[order.shippingAddress.postalCode, order.shippingAddress.city]
                  .filter(Boolean)
                  .join(' ')}
                {order.shippingAddress.governorate
                  ? ` · ${order.shippingAddress.governorate}`
                  : ''}
                {order.shippingAddress.country ? ` · ${order.shippingAddress.country}` : ''}
              </p>
            ) : (
              <p className="text-sm text-ink-400">Adresse non enregistrée pour cette commande.</p>
            )}
          </AdminField>
        </div>

        {/* P2-5 : journal des statuts, du plus récent au plus ancien. */}
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-ink-400">
            Historique des statuts
          </p>
          {historyLoading ? (
            <p className="text-sm text-ink-400">Chargement de l’historique…</p>
          ) : history.length === 0 ? (
            <p className="text-sm text-ink-400">
              Aucun mouvement enregistré pour cette commande.
            </p>
          ) : (
            <ol className="space-y-2 rounded-[10px] border border-ink-100 p-4">
              {history.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold text-ink-900">
                      {entry.fromStatus
                        ? `${STATUS_LABEL[entry.fromStatus] || entry.fromStatus} → ${
                            STATUS_LABEL[entry.toStatus] || entry.toStatus
                          }`
                        : `Créée · ${STATUS_LABEL[entry.toStatus] || entry.toStatus}`}
                    </span>
                    {entry.note && (
                      <span className="block text-xs text-ink-500">{entry.note}</span>
                    )}
                    <span className="block text-xs text-ink-400">
                      {entry.changedBy === 'system' || !entry.changedBy
                        ? 'Système'
                        : `Administrateur ${entry.changedBy.slice(0, 8)}`}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-ink-400">
                    {entry.createdAt
                      ? new Date(entry.createdAt).toLocaleString('fr-FR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '—'}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-ink-400">Articles</p>
          {order.items?.length ? (
            <ul className="divide-y divide-gray-50 rounded-[10px] border border-ink-100">
              {order.items.map((item, index) => (
                <li key={`${item.name}-${index}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="min-w-0 truncate text-ink-800">
                    {item.name || 'Article'} <span className="text-ink-400">x {item.quantity || 0}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-ink-950">
                    {money(Number(item.price || 0) * Number(item.quantity || 0))}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-400">Aucun détail d’article enregistré.</p>
          )}
        </div>
      </div>
    )}
  </AdminModal>
);

export default AdminOrders;
