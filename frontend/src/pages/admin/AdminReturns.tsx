import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Download, RefreshCw, Search, Undo2, X } from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminField,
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
  AdminModal,
  ADMIN_ROW,
  INPUT,
  SURFACE,
  type BadgeTone,
} from '../../components/admin/ui';
import { errorFromException, errorFromResponse, type FriendlyError } from '../../utils/apiError';
import { writeHeaders } from '../../utils/csrf';
import { csvFileName, downloadCsv, nextSort, sortRows, toCsv } from '../../utils/tableTools';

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

const STATUS_TONE: Record<string, BadgeTone> = {
  requested: 'warning',
  approved: 'success',
  rejected: 'danger',
  in_transit: 'neutral',
  received: 'neutral',
  completed: 'success',
};

const REASON_LABEL: Record<string, string> = {
  defective: 'Produit défectueux',
  wrong_item: 'Erreur d’article',
  not_as_described: 'Non conforme à la fiche',
  changed_mind: 'Changement d’avis',
  other: 'Autre',
};

const amount = (item: AdminReturn) => Number(item.refundAmount ?? item.refund?.amount ?? 0);
const money = (value: number) => `${value.toFixed(3)} TND`;
const date = (value?: string) =>
  value ? new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

/**
 * Projection d'un retour vers les valeurs réellement affichées (référence
 * courte, libellés, montant). Définie hors du composant : le tri la consomme
 * dans un `useMemo`, elle doit donc exister avant le premier rendu.
 */
const row = (item: AdminReturn) => {
  const id = item.id || item._id || '';
  return {
    key: id,
    reference: item.orderNumber || id.slice(0, 8).toUpperCase(),
    createdAt: date(item.createdAt),
    reason: REASON_LABEL[item.reason] || item.reason,
    notes: item.notes,
    status: item.status,
    amount: amount(item),
  };
};

/**
 * Retours et remboursements.
 *
 * Les décisions passent par une modale unique : plus de dialogue natif du
 * navigateur, qui bloquait la page et empêchait de valider le motif
 * obligatoire. Les boutons appellent PUT /api/returns/:id/approve|reject.
 */
const AdminReturns: React.FC = () => {
  const [returns, setReturns] = useState<AdminReturn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FriendlyError | null>(null);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  // Modale de décision : approve (confirmation) ou reject (motif obligatoire).
  const [decision, setDecision] = useState<{ item: AdminReturn; kind: 'approve' | 'reject' } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [decisionError, setDecisionError] = useState<string | null>(null);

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

  const submitDecision = async () => {
    if (!decision) return;
    const { item, kind } = decision;
    const id = item.id || item._id;
    if (!id) return;

    if (kind === 'reject' && !rejectionReason.trim()) {
      setDecisionError('Le motif du refus est obligatoire : il est enregistré avec la décision.');
      return;
    }

    setDecisionError(null);
    setPendingId(id);
    try {
      const response = await fetch(`/api/returns/${id}/${kind}`, {
        method: 'PUT',
        credentials: 'include',
        headers: await writeHeaders(),
        body: JSON.stringify(kind === 'reject' ? { rejectionReason: rejectionReason.trim() } : {}),
      });
      if (!response.ok) {
        const friendly = await errorFromResponse(response, `Le retour n’a pas pu être ${kind === 'approve' ? 'approuvé' : 'refusé'}.`);
        setDecisionError(friendly.message);
        return;
      }
      setReturns((current) =>
        current.map((row) =>
          (row.id || row._id) === id
            ? { ...row, status: (kind === 'approve' ? 'approved' : 'rejected') as ReturnStatus }
            : row,
        ),
      );
      setNotice({ type: 'ok', text: `Retour ${kind === 'approve' ? 'approuvé' : 'refusé'}.` });
      setDecision(null);
      setRejectionReason('');
    } catch (err) {
      setDecisionError(errorFromException(err).message);
    } finally {
      setPendingId(null);
    }
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return returns;
    return returns.filter((item) =>
      [item.orderNumber, item.orderId, item.reason, REASON_LABEL[item.reason], item.notes]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [returns, search]);

  /**
   * P2-4 (suite) : tri par colonne sur les retours affichés.
   * Les clés triées sont les valeurs *normalisées* de `row()` — un statut trié
   * brut trierait par identifiant technique (`requested`, `approved`…), pas
   * par le libellé que l'admin a sous les yeux.
   */
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const handleSort = (column: string) => setSort((current) => nextSort(current, column));

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    // Une seule normalisation par ligne, puis tri sur la valeur calculée.
    const enriched = filtered.map((item) => ({ item, view: row(item) }));
    const ordered = sortRows(enriched, `view.${sort.key}`, sort.direction);
    return ordered.map((entry) => entry.item);
  }, [filtered, sort]);

  // Statistiques réelles sur les retours chargés.
  const pending = returns.filter((item) => item.status === 'requested').length;
  const approved = returns.filter((item) => item.status === 'approved').length;
  const refundable = returns
    .filter((item) => item.status !== 'rejected')
    .reduce((sum, item) => sum + amount(item), 0);

  const decisionButtons = (item: AdminReturn) => {
    const id = item.id || item._id || '';
    const decided = item.status === 'approved' || item.status === 'rejected';
    if (decided) return <span className="text-xs text-ink-400">Décision enregistrée</span>;

    return (
      <div className="flex flex-wrap justify-end gap-2">
        <AdminButton
          size="sm"
          disabled={pendingId === id || !id}
          onClick={() => {
            setRejectionReason('');
            setDecisionError(null);
            setDecision({ item, kind: 'approve' });
          }}
          icon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Approuver
        </AdminButton>
        <AdminButton
          size="sm"
          variant="danger"
          disabled={pendingId === id || !id}
          onClick={() => {
            setRejectionReason('');
            setDecisionError(null);
            setDecision({ item, kind: 'reject' });
          }}
          icon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Refuser
        </AdminButton>
      </div>
    );
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader
          title="Retours"
          description="Demandes de retour et remboursements, décidés au cas par cas."
          actions={
            <>
              <AdminButton
                variant="secondary"
                onClick={() => {
                  const csv = toCsv(sorted, [
                    { header: 'Commande', value: (item) => row(item).reference },
                    { header: 'Déposé le', value: (item) => row(item).createdAt },
                    { header: 'Motif', value: (item) => row(item).reason },
                    { header: 'Notes', value: (item) => row(item).notes || '' },
                    { header: 'Statut', value: (item) => STATUS_LABEL[item.status] || item.status },
                    {
                      header: 'Remboursement (TND)',
                      value: (item) => (row(item).amount > 0 ? row(item).amount.toFixed(3) : ''),
                    },
                  ]);
                  downloadCsv(csv, csvFileName('retours'));
                }}
                disabled={sorted.length === 0}
                icon={<Download className="h-4 w-4" aria-hidden="true" />}
              >
                Exporter en CSV
              </AdminButton>
              <AdminButton
                variant="secondary"
                onClick={fetchReturns}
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

        <AdminStatGrid columns={3}>
          <AdminStatCard
            label="À traiter"
            value={pending}
            hint={pending > 0 ? 'Demandes en attente de décision' : 'Aucune demande en attente'}
            tone={pending > 0 ? 'warning' : 'neutral'}
            icon={<Undo2 className="h-4 w-4" aria-hidden="true" />}
          />
          <AdminStatCard label="Approuvés" value={approved} hint="Remboursements engagés" tone="success" />
          <AdminStatCard label="Montant concerné" value={money(refundable)} hint="Hors demandes refusées" />
        </AdminStatGrid>

        <AdminToolbar>
          <AdminSearch
            value={search}
            onChange={setSearch}
            placeholder="Référence de commande, motif…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher un retour"
          />
          <AdminSelect label="Filtrer par statut" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">Tous les statuts</option>
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </AdminSelect>
        </AdminToolbar>

        {error ? (
          <AdminError error={error} onRetry={fetchReturns} />
        ) : loading ? (
          <AdminLoading label="Chargement des retours…" />
        ) : filtered.length === 0 ? (
          <AdminCard flush>
            <AdminEmpty
              title={returns.length === 0 ? 'Aucun retour à traiter' : 'Aucun retour ne correspond'}
              description={
                returns.length === 0
                  ? 'Les demandes de retour déposées par les clients apparaîtront ici, avec leur motif et le montant à rembourser.'
                  : 'Effacez la recherche ou changez de filtre pour voir les autres demandes.'
              }
            />
          </AdminCard>
        ) : (
          <>
            <div className="space-y-3 lg:hidden">
              {sorted.map((item) => {
                const data = row(item);
                return (
                  <div key={data.key} className={`${SURFACE} p-4`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink-950">{data.reference}</p>
                        <p className="text-xs text-ink-400">{data.createdAt}</p>
                      </div>
                      <AdminBadge tone={STATUS_TONE[item.status] || 'neutral'} dot>
                        {STATUS_LABEL[item.status] || item.status}
                      </AdminBadge>
                    </div>
                    <div className="mt-2 space-y-1 text-sm">
                      <p className="font-semibold text-ink-900">{data.reason}</p>
                      {data.notes && <p className="text-xs text-ink-400">{data.notes}</p>}
                      <p className="text-xs text-ink-500">Remboursement : {data.amount > 0 ? money(data.amount) : '—'}</p>
                    </div>
                    <div className="mt-3 flex justify-end border-t border-ink-100 pt-3">{decisionButtons(item)}</div>
                  </div>
                );
              })}
            </div>

            <div className="hidden lg:block">
              <AdminTable aria-label="Demandes de retour">
                <AdminThead>
                  <tr>
                    <AdminSortableTh column="reference" sort={sort} onSort={handleSort}>Commande</AdminSortableTh>
                    <AdminSortableTh column="reason" sort={sort} onSort={handleSort}>Motif</AdminSortableTh>
                    <AdminSortableTh column="status" sort={sort} onSort={handleSort}>Statut</AdminSortableTh>
                    <AdminSortableTh column="amount" sort={sort} onSort={handleSort} align="right">Remboursement</AdminSortableTh>
                    <AdminTh align="right">Décision</AdminTh>
                  </tr>
                </AdminThead>
                <tbody>
                  {sorted.map((item) => {
                    const data = row(item);
                    return (
                      <tr key={data.key} className={ADMIN_ROW}>
                        <AdminTd>
                          <p className="font-bold text-ink-950">{data.reference}</p>
                          <p className="text-xs text-ink-400">{data.createdAt}</p>
                        </AdminTd>
                        <AdminTd>
                          <p className="font-medium text-ink-900">{data.reason}</p>
                          {data.notes && <p className="text-xs text-ink-400">{data.notes}</p>}
                        </AdminTd>
                        <AdminTd>
                          <AdminBadge tone={STATUS_TONE[item.status] || 'neutral'} dot>
                            {STATUS_LABEL[item.status] || item.status}
                          </AdminBadge>
                        </AdminTd>
                        <AdminTd className="font-semibold text-ink-950">
                          {data.amount > 0 ? money(data.amount) : '—'}
                        </AdminTd>
                        <AdminTd align="right">{decisionButtons(item)}</AdminTd>
                      </tr>
                    );
                  })}
                </tbody>
              </AdminTable>
            </div>
          </>
        )}
      </div>

      {/* Modale de décision — même gabarit que les autres fenêtres */}
      <AdminModal
        open={Boolean(decision)}
        onClose={() => {
          setDecision(null);
          setDecisionError(null);
        }}
        size="md"
        title={decision?.kind === 'approve' ? 'Approuver le retour' : 'Refuser le retour'}
        description={
          decision
            ? `Commande ${decision.item.orderNumber || (decision.item.id || decision.item._id || '').slice(0, 8).toUpperCase()} — ${money(amount(decision.item))}`
            : undefined
        }
        footer={
          <>
            <AdminButton
              variant="secondary"
              onClick={() => {
                setDecision(null);
                setDecisionError(null);
              }}
            >
              Annuler
            </AdminButton>
            <AdminButton
              onClick={submitDecision}
              disabled={pendingId !== null}
              variant={decision?.kind === 'reject' ? 'danger' : 'primary'}
            >
              {decision?.kind === 'approve' ? 'Confirmer l’approbation' : 'Confirmer le refus'}
            </AdminButton>
          </>
        }
      >
        {decision?.kind === 'approve' ? (
          <p className="text-sm text-ink-700">
            Le remboursement est déclenché et la décision est <strong>définitive</strong>. Le client en est informé.
          </p>
        ) : (
          <AdminField
            label="Motif du refus"
            required
            hint="Enregistré avec la décision et visible en interne uniquement."
          >
            <textarea
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              rows={3}
              autoFocus
              placeholder="Ex. : hors délai légal de rétractation"
              className={INPUT}
            />
          </AdminField>
        )}
        {decisionError && (
          <p role="alert" className="mt-3 rounded-[10px] border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {decisionError}
          </p>
        )}
      </AdminModal>
    </AdminShell>
  );
};

export default AdminReturns;
