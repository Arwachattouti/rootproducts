import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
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
import { readHeaders, writeHeaders } from '../../utils/csrf';
import { formatOrderReference } from '../../utils/orderReference';

type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

interface AdminOrder {
  _id?: string;
  id?: string;
  orderNumber?: number | null;
  invoiceNumber?: string | null;
  userId?: string;
  status: OrderStatus;
  total: number;
  isPaid?: boolean;
  createdAt?: string;
  trackingNumber?: string | null;
  isDemo?: boolean;
  notes?: string | null;
  customerPhone?: string | null;
  shippingCost?: number;
  shippingAddress?: { street?: string; city?: string; postalCode?: string; country?: string; firstName?: string; lastName?: string; email?: string; phone?: string };
  user?: { firstName?: string; lastName?: string; email?: string } | null;
  items?: Array<{ name?: string; quantity?: number; price?: number; variationWeight?: string | null }>;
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
  const [kind, setKind] = useState<'real' | 'demo' | 'all'>('real');
  // Le terme peut venir de la recherche globale de l'en-tête (`?q=`).
  const [searchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') || '');
  const [search, setSearch] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  // Détail en modale : plus de navigation hors de l'écran pour consulter une commande.
  const [detail, setDetail] = useState<AdminOrder | null>(null);

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (status !== 'all') params.set('status', status);
    if (kind !== 'real') params.set('kind', kind);
    if (search.trim()) params.set('search', search.trim());
    return params.toString();
  }, [page, search, status, kind]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/orders?${query}`, {
        credentials: 'include',
        headers: readHeaders(),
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
  }, [status, kind]);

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

  const changeStatus = async (order: AdminOrder, next: OrderStatus) => {
    if (order.isDemo) {
      setNotice({ type: 'error', text: 'Commande de démonstration : ne pas expédier.' });
      return;
    }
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

  const units = (order: AdminOrder) =>
    (order.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  /* ── Statistiques : calculées depuis les données réellement chargées ── */
  const pendingCount = orders.filter((order) => !order.isDemo && order.status === 'pending').length;
  const paidTotal = orders.filter((order) => !order.isDemo && order.isPaid).reduce((sum, order) => sum + Number(order.total || 0), 0);
  const pageRevenue = orders
    .filter((order) => !order.isDemo && order.status !== 'cancelled')
    .reduce((sum, order) => sum + Number(order.total || 0), 0);

  const statusActions = (order: AdminOrder) => {
    const id = orderId(order);
    return (
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setDetail(order)} className={ADMIN_ICON_BUTTON} aria-label="Voir le détail">
          <Eye className="h-4 w-4" aria-hidden="true" />
        </button>
        {!order.isDemo && NEXT_STATUS[order.status]?.map((next) => (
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
        {id && !order.isDemo && order.invoiceNumber && (
          <a
            href={`/api/orders/${id}/invoice`}
            target="_blank"
            rel="noreferrer"
            className={adminButtonClass('secondary', 'sm')}
            title="Ancienne facture : fichier et conformité à vérifier"
          >
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" /> Facture existante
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
            <AdminButton
              variant="secondary"
              onClick={fetchOrders}
              icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            >
              Rafraîchir
            </AdminButton>
          }
        />

        <div role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Émission de nouvelles factures suspendue</p>
          <p className="mt-1">Les commandes restent enregistrables sans facture automatique ; aucune émission ultérieure n’est prévue automatiquement. Les factures existantes ne sont pas supprimées, mais leur disponibilité et leur conformité restent à vérifier. Faites valider la procédure temporaire par votre conseil comptable ou juridique avant toute vente.</p>
        </div>

        {notice && (
          <div
            role={notice.type === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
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
            label={kind === 'demo' ? 'Démonstrations' : kind === 'all' ? 'Commandes et démonstrations' : 'Commandes réelles'}
            value={pagination.total}
            hint="Selon les filtres sélectionnés"
            icon={<ShoppingCart className="h-4 w-4" aria-hidden="true" />}
          />
          <AdminStatCard
            label="En attente"
            value={pendingCount}
            hint={pendingCount > 0 ? 'À confirmer' : 'Rien à traiter'}
            tone={pendingCount > 0 ? 'warning' : 'neutral'}
          />
          <AdminStatCard label="Montant de la page" value={money(pageRevenue)} hint="Hors annulations et démonstrations" />
          <AdminStatCard label="Encaissé (page)" value={money(paidTotal)} hint="Commandes réelles marquées payées" />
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
            label="Type de commandes"
            value={kind}
            onChange={(event) => setKind(event.target.value as typeof kind)}
          >
            <option value="real">Commandes réelles</option>
            <option value="demo">Démonstrations</option>
            <option value="all">Toutes</option>
          </AdminSelect>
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
              title={search || status !== 'all' || kind !== 'real' ? 'Aucune commande ne correspond' : 'Aucune commande réelle pour le moment'}
              description={
                search || status !== 'all' || kind !== 'real'
                  ? 'Modifiez les filtres ou effacez la recherche pour voir les autres commandes.'
                  : 'Les ventes apparaîtront ici. Les commandes de démonstration restent accessibles via le filtre.'
              }
            />
          </AdminCard>
        ) : (
          <>
            {/* Mobile */}
            <div className="space-y-3 lg:hidden">
              {orders.map((order) => {
                const id = orderId(order);
                return (
                  <div key={id} className={`${SURFACE} p-4`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-black text-gray-900">{formatOrderReference(order.orderNumber, order.isDemo)}</p>
                        <p className="text-xs text-gray-400">{date(order.createdAt)}</p>
                        {order.isDemo && <AdminBadge tone="warning">DÉMO — NE PAS EXPÉDIER</AdminBadge>}
                      </div>
                      <AdminBadge tone={STATUS_TONE[order.status]} dot>
                        {STATUS_LABEL[order.status] || order.status}
                      </AdminBadge>
                    </div>
                    <div className="mt-3 space-y-1 text-sm">
                      <p className="font-semibold text-gray-800">
                        {order.user ? `${order.user.firstName || ''} ${order.user.lastName || ''}`.trim() : 'Compte supprimé'}
                      </p>
                      <p className="truncate text-xs text-gray-400">{order.user?.email}</p>
                      <p className="text-xs text-gray-500">
                        {units(order)} article{units(order) > 1 ? 's' : ''} · {money(order.total)}
                        {order.isPaid ? ' · payée' : ' · à encaisser'}
                      </p>
                    </div>
                    <div className="mt-3 flex justify-end border-t border-gray-50 pt-3">{statusActions(order)}</div>
                  </div>
                );
              })}
            </div>

            {/* Desktop */}
            <div className="hidden lg:block">
              <AdminTable aria-label="Liste des commandes">
                <AdminThead>
                  <tr>
                    <AdminTh>Référence</AdminTh>
                    <AdminTh>Client</AdminTh>
                    <AdminTh>Articles</AdminTh>
                    <AdminTh>Total</AdminTh>
                    <AdminTh>Statut</AdminTh>
                    <AdminTh align="right">Actions</AdminTh>
                  </tr>
                </AdminThead>
                <tbody>
                  {orders.map((order) => {
                    const id = orderId(order);
                    return (
                      <tr key={id} className={ADMIN_ROW}>
                        <AdminTd>
                          <p className="font-bold text-gray-900">{formatOrderReference(order.orderNumber, order.isDemo)}</p>
                          <p className="text-xs text-gray-400">{date(order.createdAt)}</p>
                          {order.isDemo && <AdminBadge tone="warning">DÉMO — NE PAS EXPÉDIER</AdminBadge>}
                        </AdminTd>
                        <AdminTd>
                          {order.user ? (
                            <>
                              <p className="font-semibold text-gray-800">
                                {order.user.firstName} {order.user.lastName}
                              </p>
                              <p className="text-xs text-gray-400">{order.user.email}</p>
                            </>
                          ) : (
                            <span className="text-gray-400">Compte supprimé</span>
                          )}
                        </AdminTd>
                        <AdminTd className="text-gray-500">
                          {units(order)} article{units(order) > 1 ? 's' : ''}
                        </AdminTd>
                        <AdminTd>
                          <span className="font-bold text-gray-900">{money(order.total)}</span>
                          <span className="block text-xs text-gray-400">{order.isPaid ? 'Payée' : 'À encaisser'}</span>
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
      <AdminOrderDetail order={detail} onClose={() => setDetail(null)} onStatus={changeStatus} pendingId={pendingId} />
    </AdminShell>
  );
};

/** Modale de détail : utilise le composant commun comme tous les autres écrans. */
const AdminOrderDetail: React.FC<{
  order: AdminOrder | null;
  onClose: () => void;
  onStatus: (order: AdminOrder, next: OrderStatus) => void;
  pendingId: string | null;
}> = ({ order, onClose, onStatus, pendingId }) => (
  <AdminModal
    open={Boolean(order)}
    onClose={onClose}
    size="md"
    title={formatOrderReference(order?.orderNumber, order?.isDemo)}
    description={date(order?.createdAt)}
    footer={
      order ? (
        <>
          {!order.isDemo && NEXT_STATUS[order.status]?.map((next) => (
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
        {order.isDemo && <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">Commande de démonstration — ne pas expédier. {order.notes || ''}</div>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AdminField label="Client">
            <p className="text-sm font-semibold text-gray-800">
              {order.user ? `${order.user.firstName || ''} ${order.user.lastName || ''}`.trim() : 'Compte supprimé'}
            </p>
            <p className="text-xs text-gray-400">{order.user?.email || '—'}</p>
          </AdminField>
          <AdminField label="Statut">
            <AdminBadge tone={STATUS_TONE[order.status]} dot>
              {STATUS_LABEL[order.status] || order.status}
            </AdminBadge>
          </AdminField>
          <AdminField label="Montant">
            <p className="text-sm font-black text-gray-900">{money(order.total)}</p>
            <p className="text-xs text-gray-400">{order.isPaid ? 'Payée' : 'À encaisser'}</p>
          </AdminField>
          <AdminField label="Suivi">
            <p className="text-sm font-semibold text-gray-800">{order.trackingNumber || '—'}</p>
          </AdminField>
        </div>

        {order.shippingAddress && (
          <AdminField label="Destinataire et livraison">
            <p className="text-sm font-semibold text-gray-800">{[order.shippingAddress.firstName, order.shippingAddress.lastName].filter(Boolean).join(' ') || 'Destinataire non renseigné'}</p>
            <p className="text-sm text-gray-600">{order.shippingAddress.street}</p>
            <p className="text-sm text-gray-600">{[order.shippingAddress.postalCode, order.shippingAddress.city, order.shippingAddress.country].filter(Boolean).join(' ')}</p>
            <p className="text-sm text-gray-600">{order.shippingAddress.phone || order.customerPhone || 'Téléphone non renseigné'}</p>
            {order.shippingAddress.email && <p className="text-sm text-gray-600">{order.shippingAddress.email}</p>}
            {typeof order.shippingCost === 'number' && <p className="mt-1 text-xs text-gray-500">Livraison : {money(order.shippingCost)}</p>}
          </AdminField>
        )}

        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-gray-400">Articles</p>
          {order.items?.length ? (
            <ul className="divide-y divide-gray-50 rounded-xl border border-gray-100">
              {order.items.map((item, index) => (
                <li key={`${item.name}-${index}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="min-w-0 truncate text-gray-700">
                    {item.name || 'Article'}{item.variationWeight ? ` (${item.variationWeight})` : ''} <span className="text-gray-400">x {item.quantity || 0}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-gray-900">
                    {money(Number(item.price || 0) * Number(item.quantity || 0))}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-400">Aucun détail d’article enregistré.</p>
          )}
        </div>
      </div>
    )}
  </AdminModal>
);

export default AdminOrders;
