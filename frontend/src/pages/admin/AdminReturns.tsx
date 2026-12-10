import React, { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, X } from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import { errorFromException, errorFromResponse, type FriendlyError } from '../../utils/apiError';
import { writeHeaders } from '../../utils/csrf';

type ReturnStatus = 'requested' | 'approved' | 'rejected' | 'in_transit' | 'received' | 'completed';

interface AdminReturn {
  id?: string;
  _id?: string;
  orderId?: string;
  orderNumber?: string | null;
  userId?: string;
  reason: string;
  status: ReturnStatus;
  refundAmount?: number | null;
  refund?: { amount?: number } | null;
  createdAt?: string;
  notes?: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  requested: 'Demandé',
  approved: 'Approuvé',
  rejected: 'Refusé',
  in_transit: 'En transit',
  received: 'Reçu',
  completed: 'Clôturé',
};

const REASON_LABEL: Record<string, string> = {
  defective: 'Produit défectueux',
  wrong_item: 'Erreur d’article',
  not_as_described: 'Non conforme à la fiche',
  changed_mind: 'Changement d’avis',
  other: 'Autre',
};

/**
 * Retours et remboursements.
 *
 * Les boutons « Approve » / « Reject » étaient inertes : ils appellent
 * maintenant PUT /api/returns/:id/approve|reject et reflètent le résultat
 * (message de succès, erreur lisible, état vide, chargement).
 */
const AdminReturns: React.FC = () => {
  const [returns, setReturns] = useState<AdminReturn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FriendlyError | null>(null);
  const [status, setStatus] = useState('all');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const fetchReturns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = status !== 'all' ? `?status=${status}` : '';
      const response = await fetch(`/api/returns${params}`, {
        credentials: 'include',
        headers: await writeHeaders({ 'Content-Type': 'application/json' }),
      });
      if (!response.ok) {
        setError(await errorFromResponse(response, 'Impossible de charger les retours.'));
        setReturns([]);
        return;
      }
      const body = await response.json();
      setReturns(Array.isArray(body) ? body : body?.data || body?.returns || []);
    } catch (err) {
      setError(errorFromException(err, 'Impossible de charger les retours.'));
      setReturns([]);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    fetchReturns();
  }, [fetchReturns]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const decide = async (item: AdminReturn, decision: 'approve' | 'reject') => {
    const id = item.id || item._id;
    if (!id) return;
    const label = decision === 'approve' ? 'approuvé' : 'refusé';

    let rejectionReason = '';
    if (decision === 'approve') {
      if (!window.confirm('Approuver ce retour ? Le remboursement est déclenché et la décision est définitive.')) {
        return;
      }
    } else {
      // Le motif est obligatoire côté API : sans lui la décision est refusée (400).
      const reason = window.prompt('Motif du refus (visible en interne) :');
      if (reason === null) return;
      rejectionReason = reason.trim();
      if (!rejectionReason) {
        setNotice({ type: 'error', text: 'Indiquez le motif du refus : il est obligatoire.' });
        return;
      }
    }

    setPendingId(id);
    try {
      const response = await fetch(`/api/returns/${id}/${decision}`, {
        method: 'PUT',
        credentials: 'include',
        headers: await writeHeaders(),
        body: JSON.stringify(decision === 'reject' ? { rejectionReason } : {}),
      });
      if (!response.ok) {
        const friendly = await errorFromResponse(response, `Le retour n’a pas pu être ${label}.`);
        setNotice({ type: 'error', text: friendly.message });
        return;
      }
      setReturns((current) =>
        current.map((row) =>
          (row.id || row._id) === id
            ? { ...row, status: decision === 'approve' ? ('approved' as ReturnStatus) : ('rejected' as ReturnStatus) }
            : row,
        ),
      );
      setNotice({ type: 'ok', text: `Retour ${label}.` });
    } catch (err) {
      setNotice({ type: 'error', text: errorFromException(err).message });
    } finally {
      setPendingId(null);
    }
  };

  const amount = (item: AdminReturn) =>
    Number(item.refundAmount ?? item.refund?.amount ?? 0);

  return (
    <AdminShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-seasons text-3xl text-[#4B2E05]">Retours</h1>
            <p className="text-sm text-[#4B2E05]/60 mt-1">Demandes de retour et remboursements</p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              aria-label="Filtrer par statut"
              className="px-4 py-2.5 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05]"
            >
              <option value="all">Tous les statuts</option>
              {Object.entries(STATUS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={fetchReturns}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#4B2E05]/20 text-[#4B2E05] text-sm font-seasons hover:border-[#357A32] transition-colors"
            >
              <RefreshCw className="h-4 w-4" /> Rafraîchir
            </button>
          </div>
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

        {error ? (
          <AdminError error={error} onRetry={fetchReturns} />
        ) : loading ? (
          <AdminLoading label="Chargement des retours…" />
        ) : returns.length === 0 ? (
          <div className="bg-white border border-[#4B2E05]/10 rounded-2xl">
            <AdminEmpty
              title="Aucun retour à traiter"
              description="Les demandes de retour déposées par les clients apparaîtront ici, avec leur motif et le montant à rembourser."
            />
          </div>
        ) : (
          <div className="bg-white border border-[#4B2E05]/10 rounded-2xl overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#F5F2EA] text-[#4B2E05]/70 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Commande</th>
                  <th className="px-4 py-3">Motif</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3">Remboursement</th>
                  <th className="px-4 py-3 text-right">Décision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4B2E05]/10">
                {returns.map((item) => {
                  const id = item.id || item._id || '';
                  const decided = item.status === 'approved' || item.status === 'rejected';
                  return (
                    <tr key={id} className="align-top">
                      <td className="px-4 py-4">
                        <p className="font-seasons text-[#4B2E05]">
                          {item.orderNumber || id.slice(0, 8).toUpperCase()}
                        </p>
                        <p className="text-xs text-[#4B2E05]/45">
                          {item.createdAt ? new Date(item.createdAt).toLocaleDateString('fr-FR') : '—'}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/75">
                        {REASON_LABEL[item.reason] || item.reason}
                        {item.notes && <p className="text-xs text-[#4B2E05]/45 mt-1">{item.notes}</p>}
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F5F2EA] text-[#4B2E05]">
                          {STATUS_LABEL[item.status] || item.status}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/75">
                        {amount(item) > 0 ? `${amount(item).toFixed(3)} TND` : '—'}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          {decided ? (
                            <span className="text-xs text-[#4B2E05]/45">Décision enregistrée</span>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={pendingId === id}
                                onClick={() => decide(item, 'approve')}
                                className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg bg-[#357A32] text-white hover:bg-[#4B2E05] disabled:opacity-50 transition-colors"
                              >
                                <Check className="h-3.5 w-3.5" /> Approuver
                              </button>
                              <button
                                type="button"
                                disabled={pendingId === id}
                                onClick={() => decide(item, 'reject')}
                                className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-50 transition-colors"
                              >
                                <X className="h-3.5 w-3.5" /> Refuser
                              </button>
                            </>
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
      </div>
    </AdminShell>
  );
};

export default AdminReturns;
