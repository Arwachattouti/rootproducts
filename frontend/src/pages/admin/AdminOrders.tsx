import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ExternalLink, Eye, RefreshCw, Search } from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import { errorFromException, errorFromResponse, type FriendlyError } from '../../utils/apiError';
import { writeHeaders } from '../../utils/csrf';

type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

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
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  shipped: 'Expédiée',
  delivered: 'Livrée',
  cancelled: 'Annulée',
};

/** Transitions proposées : on ne « rétrograde » pas une commande livrée. */
const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

const AdminOrders: React.FC = () => {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FriendlyError | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'all' | OrderStatus>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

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
  }, [query]);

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

  // Le statut et la recherche sont filtrés par l'API (GET /api/orders?status=&search=) :
  // la pagination et le compteur portent donc sur le résultat filtré.
  const filtered = orders;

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
      setNotice({ type: 'ok', text: `Commande passée en « ${STATUS_LABEL[next]} ».` });
    } catch (err) {
      setNotice({ type: 'error', text: errorFromException(err).message });
    } finally {
      setPendingId(null);
    }
  };

  const units = (order: AdminOrder) =>
    (order.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-seasons text-3xl text-[#4B2E05]">Commandes</h1>
            <p className="text-sm text-[#4B2E05]/60 mt-1">
              {pagination.total > 0
                ? `${pagination.total} commande${pagination.total > 1 ? 's' : ''} enregistrée${pagination.total > 1 ? 's' : ''}`
                : 'Suivi et changement de statut des commandes'}
            </p>
          </div>
          <button
            type="button"
            onClick={fetchOrders}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#4B2E05]/20 text-[#4B2E05] text-sm font-seasons hover:border-[#357A32] transition-colors"
          >
            <RefreshCw className="h-4 w-4" /> Rafraîchir
          </button>
        </header>

        {notice && (
          <div
            role={notice.type === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border p-4 text-sm font-seasons ${
              notice.type === 'error'
                ? 'bg-red-50 border-red-200 text-[#4B2E05]'
                : 'bg-[#357A32]/10 border-[#357A32]/30 text-[#4B2E05]'
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <label className="relative flex-1">
            <span className="sr-only">Rechercher une commande</span>
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#4B2E05]/40" aria-hidden="true" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Client, e-mail ou référence…"
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
            />
          </label>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
            aria-label="Filtrer par statut"
            className="px-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05]"
          >
            <option value="all">Tous les statuts</option>
            {(Object.keys(STATUS_LABEL) as OrderStatus[]).map((value) => (
              <option key={value} value={value}>
                {STATUS_LABEL[value]}
              </option>
            ))}
          </select>
        </div>

        {error ? (
          <AdminError error={error} onRetry={fetchOrders} />
        ) : loading ? (
          <AdminLoading label="Chargement des commandes…" />
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-[#4B2E05]/10 rounded-2xl">
            <AdminEmpty
              title={orders.length === 0 ? 'Aucune commande pour le moment' : 'Aucune commande ne correspond'}
              description={
                orders.length === 0
                  ? 'Les commandes passées sur la boutique apparaîtront ici dès la première vente.'
                  : 'Modifiez le statut ou effacez la recherche pour voir les autres commandes.'
              }
            />
          </div>
        ) : (
          <div className="bg-white border border-[#4B2E05]/10 rounded-2xl overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#F5F2EA] text-[#4B2E05]/70 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Référence</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Articles</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4B2E05]/10">
                {filtered.map((order) => {
                  const id = order.id || order._id || '';
                  return (
                    <tr key={id} className="align-top">
                      <td className="px-4 py-4">
                        <p className="font-seasons text-[#4B2E05]">{id.slice(0, 8).toUpperCase()}</p>
                        <p className="text-xs text-[#4B2E05]/45">
                          {order.createdAt ? new Date(order.createdAt).toLocaleDateString('fr-FR') : '—'}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/80">
                        {order.user ? (
                          <>
                            <p>
                              {order.user.firstName} {order.user.lastName}
                            </p>
                            <p className="text-xs text-[#4B2E05]/45">{order.user.email}</p>
                          </>
                        ) : (
                          <span className="text-[#4B2E05]/40">Compte supprimé</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/70">
                        {units(order)} article{units(order) > 1 ? 's' : ''}
                      </td>
                      <td className="px-4 py-4 text-sm font-semibold text-[#357A32]">
                        {Number(order.total).toFixed(3)} TND
                        <span className="block text-xs font-normal text-[#4B2E05]/45">
                          {order.isPaid ? 'Payée' : 'À encaisser'}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F5F2EA] text-[#4B2E05]">
                          {STATUS_LABEL[order.status] || order.status}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          {id && (
                            <Link
                              to={`/commande/${id}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg border border-[#4B2E05]/20 hover:border-[#357A32] text-[#4B2E05] transition-colors"
                            >
                              <Eye className="h-3.5 w-3.5" /> Voir
                            </Link>
                          )}
                          {NEXT_STATUS[order.status]?.map((next) => (
                            <button
                              key={next}
                              type="button"
                              disabled={pendingId === id}
                              onClick={() => changeStatus(order, next)}
                              className={`text-xs font-semibold px-3 py-2 rounded-lg transition-colors disabled:opacity-50 ${
                                next === 'cancelled'
                                  ? 'border border-red-200 text-red-700 hover:bg-red-50'
                                  : 'bg-[#357A32] text-white hover:bg-[#4B2E05]'
                              }`}
                            >
                              {next === 'cancelled' ? 'Annuler' : STATUS_LABEL[next]}
                            </button>
                          ))}
                          {id && (
                            <a
                              href={`/api/orders/${id}/invoice`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg border border-[#4B2E05]/20 hover:border-[#357A32] text-[#4B2E05] transition-colors"
                            >
                              <ExternalLink className="h-3.5 w-3.5" /> Facture
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!error && !loading && pagination.pages > 1 && (
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#4B2E05]/20 text-sm text-[#4B2E05] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" /> Précédent
            </button>
            <p className="text-sm text-[#4B2E05]/60">
              Page {pagination.page} sur {pagination.pages}
            </p>
            <button
              type="button"
              onClick={() => setPage((value) => Math.min(pagination.pages, value + 1))}
              disabled={page >= pagination.pages}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#4B2E05]/20 text-sm text-[#4B2E05] disabled:opacity-40"
            >
              Suivant <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </AdminShell>
  );
};

export default AdminOrders;
