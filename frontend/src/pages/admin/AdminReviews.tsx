import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, MessageSquare, RefreshCw, Star, X } from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminField,
  AdminPageHeader,
  AdminSelect,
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
import type { ProductReview } from '../../types';

const STATUS_LABEL: Record<string, string> = {
  pending: 'En attente',
  approved: 'Publié',
  rejected: 'Refusé',
};

const STATUS_TONE: Record<string, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

const date = (value?: string) =>
  value
    ? new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '—';

/** Étoiles de la note déposée : lecture rapide dans la file. */
const Stars: React.FC<{ rating: number }> = ({ rating }) => (
  <span className="inline-flex items-center gap-1" role="img" aria-label={`${rating} sur 5`}>
    {[1, 2, 3, 4, 5].map((value) => (
      <Star
        key={value}
        aria-hidden="true"
        className={`h-3.5 w-3.5 ${value <= rating ? 'fill-current text-amber-700' : 'text-ink-200'}`}
      />
    ))}
  </span>
);

/**
 * Modération des avis clients (P0-4).
 *
 * Aucun avis n'est publié automatiquement : cette file est le seul endroit où
 * un avis passe en ligne. Publier ou refuser appelle
 * PUT /api/reviews/moderation/:id, qui recalcule la note du produit à partir
 * des seuls avis approuvés — le compteur affiché en boutique suit donc
 * toujours cette décision.
 */
const AdminReviews: React.FC = () => {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FriendlyError | null>(null);
  const [status, setStatus] = useState('pending');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [decision, setDecision] = useState<{ item: ProductReview; kind: 'approve' | 'reject' } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = status !== 'all' ? `?status=${status}` : '';
      const response = await fetch(`/api/reviews/moderation${params}`, {
        credentials: 'include',
        headers: await writeHeaders({ 'Content-Type': 'application/json' }),
      });
      if (!response.ok) {
        setError(await errorFromResponse(response, 'Impossible de charger les avis.'));
        setReviews([]);
        return;
      }
      const body = await response.json();
      setReviews(Array.isArray(body) ? body : body?.data || []);
    } catch (err) {
      setError(errorFromException(err, 'Impossible de charger les avis.'));
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const submitDecision = async () => {
    if (!decision) return;
    const { item, kind } = decision;
    if (kind === 'reject' && !rejectionReason.trim()) {
      setDecisionError('Le motif du refus est obligatoire : il est conservé avec l’avis.');
      return;
    }

    setDecisionError(null);
    setPendingId(item.id);
    try {
      const response = await fetch(`/api/reviews/moderation/${item.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: await writeHeaders(),
        body: JSON.stringify(
          kind === 'reject' ? { status: 'rejected', rejectionReason: rejectionReason.trim() } : { status: 'approved' },
        ),
      });
      if (!response.ok) {
        const friendly = await errorFromResponse(
          response,
          `L’avis n’a pas pu être ${kind === 'approve' ? 'publié' : 'refusé'}.`,
        );
        setDecisionError(friendly.message);
        return;
      }
      setReviews((current) =>
        current.map((row) =>
          row.id === item.id
            ? { ...row, status: kind === 'approve' ? 'approved' : 'rejected' }
            : row,
        ),
      );
      setNotice({
        type: 'ok',
        text:
          kind === 'approve'
            ? 'Avis publié. La note du produit est recalculée à partir des avis approuvés.'
            : 'Avis refusé. Il ne sera jamais affiché en boutique.',
      });
      setDecision(null);
      setRejectionReason('');
    } catch (err) {
      setDecisionError(errorFromException(err).message);
    } finally {
      setPendingId(null);
    }
  };

  const filtered = useMemo(() => {
    if (status !== 'all') return reviews;
    return [...reviews].sort((a, b) => {
      const rank = { pending: 0, approved: 1, rejected: 2 };
      return rank[a.status] - rank[b.status];
    });
  }, [reviews, status]);

  const pending = reviews.filter((item) => item.status === 'pending').length;
  const approved = reviews.filter((item) => item.status === 'approved').length;
  const average = approved
    ? reviews.filter((item) => item.status === 'approved').reduce((sum, item) => sum + item.rating, 0) / approved
    : 0;

  const decisionButtons = (item: ProductReview) => {
    if (item.status !== 'pending') {
      return <span className="text-xs text-ink-400">Décision enregistrée</span>;
    }
    return (
      <div className="flex flex-wrap justify-end gap-2">
        <AdminButton
          size="sm"
          disabled={pendingId === item.id}
          onClick={() => {
            setRejectionReason('');
            setDecisionError(null);
            setDecision({ item, kind: 'approve' });
          }}
          icon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Publier
        </AdminButton>
        <AdminButton
          size="sm"
          variant="danger"
          disabled={pendingId === item.id}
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

  /** Carte d'un avis (mobile) — même contenu que la ligne de tableau. */
  const reviewCard = (item: ProductReview) => (
    <div key={item.id} className={`${SURFACE} p-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink-950">{item.productName || 'Produit'}</p>
          <p className="text-xs text-ink-400">
            {item.userName || 'Client'} · {date(item.createdAt)}
          </p>
        </div>
        <AdminBadge tone={STATUS_TONE[item.status] || 'neutral'} dot>
          {STATUS_LABEL[item.status] || item.status}
        </AdminBadge>
      </div>
      <div className="mt-2 space-y-1">
        <Stars rating={item.rating} />
        <p className="text-sm text-ink-800">{item.comment}</p>
        <p className="text-xs text-ink-500">
          {item.orderNumber
            ? `Achat vérifié · commande ${item.orderNumber}`
            : 'Preuve d’achat introuvable — vérifiez avant de publier'}
        </p>
        {item.rejectionReason && <p className="text-xs text-ink-400">Motif du refus : {item.rejectionReason}</p>}
      </div>
      <div className="mt-3 flex justify-end border-t border-ink-100 pt-3">{decisionButtons(item)}</div>
    </div>
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader
          title="Avis clients"
          description="Un avis ne s’affiche qu’après votre validation. Chaque avis est rattaché à une commande livrée."
          actions={
            <AdminButton
              variant="secondary"
              onClick={fetchReviews}
              icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            >
              Rafraîchir
            </AdminButton>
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
            label="À modérer"
            value={pending}
            hint={pending > 0 ? 'Avis en attente de décision' : 'Aucun avis en attente'}
            tone={pending > 0 ? 'warning' : 'neutral'}
            icon={<MessageSquare className="h-4 w-4" aria-hidden="true" />}
          />
          <AdminStatCard label="Publiés" value={approved} hint="Visibles en boutique" tone="success" />
          <AdminStatCard
            label="Note moyenne publiée"
            value={approved > 0 ? `${average.toFixed(1)}/5` : '—'}
            hint={approved > 0 ? 'Calculée sur les avis affichés' : 'Aucun avis publié'}
          />
        </AdminStatGrid>

        <AdminToolbar>
          <AdminSelect label="Filtrer par statut" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="pending">En attente</option>
            <option value="approved">Publiés</option>
            <option value="rejected">Refusés</option>
            <option value="all">Tous</option>
          </AdminSelect>
        </AdminToolbar>

        {error ? (
          <AdminError error={error} onRetry={fetchReviews} />
        ) : loading ? (
          <AdminLoading label="Chargement des avis…" />
        ) : filtered.length === 0 ? (
          <AdminCard flush>
            <AdminEmpty
              title={status === 'pending' ? 'Aucun avis à modérer' : 'Aucun avis ne correspond'}
              description={
                status === 'pending'
                  ? 'Les avis déposés par les clients apparaîtront ici. Ils ne sont visibles en boutique qu’après publication.'
                  : 'Changez de filtre pour voir les autres avis.'
              }
            />
          </AdminCard>
        ) : (
          <>
            <div className="space-y-3 lg:hidden">{filtered.map(reviewCard)}</div>

            <div className="hidden lg:block">
              <AdminTable aria-label="Avis clients à modérer">
                <AdminThead>
                  <tr>
                    <AdminTh>Produit</AdminTh>
                    <AdminTh>Client</AdminTh>
                    <AdminTh>Avis</AdminTh>
                    <AdminTh>Statut</AdminTh>
                    <AdminTh align="right">Décision</AdminTh>
                  </tr>
                </AdminThead>
                <tbody>
                  {filtered.map((item) => (
                    <tr key={item.id} className={ADMIN_ROW}>
                      <AdminTd>
                        <p className="font-bold text-ink-950">{item.productName || 'Produit'}</p>
                        <p className="text-xs text-ink-400">
                          {item.orderNumber ? `Commande ${item.orderNumber}` : 'Preuve d’achat introuvable'}
                        </p>
                      </AdminTd>
                      <AdminTd>
                        <p className="font-medium text-ink-900">{item.userName || 'Client'}</p>
                        <p className="text-xs text-ink-400">{item.userEmail || '—'}</p>
                      </AdminTd>
                      <AdminTd className="max-w-[26rem]">
                        <Stars rating={item.rating} />
                        <p className="mt-1 text-sm text-ink-800">{item.comment}</p>
                        {item.rejectionReason && (
                          <p className="mt-1 text-xs text-ink-400">Motif : {item.rejectionReason}</p>
                        )}
                      </AdminTd>
                      <AdminTd>
                        <AdminBadge tone={STATUS_TONE[item.status] || 'neutral'} dot>
                          {STATUS_LABEL[item.status] || item.status}
                        </AdminBadge>
                        <p className="mt-1 text-xs text-ink-400">{date(item.createdAt)}</p>
                      </AdminTd>
                      <AdminTd align="right">{decisionButtons(item)}</AdminTd>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            </div>
          </>
        )}
      </div>

      <AdminModal
        open={Boolean(decision)}
        onClose={() => {
          setDecision(null);
          setDecisionError(null);
        }}
        size="md"
        title={decision?.kind === 'approve' ? 'Publier cet avis' : 'Refuser cet avis'}
        description={
          decision ? `${decision.item.productName || 'Produit'} — ${decision.item.userName || 'client'}` : undefined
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
              {decision?.kind === 'approve' ? 'Publier l’avis' : 'Confirmer le refus'}
            </AdminButton>
          </>
        }
      >
        {decision?.kind === 'approve' ? (
          <p className="text-sm text-ink-700">
            L’avis devient visible sur la fiche produit et entre dans la note moyenne, qui est recalculée
            immédiatement à partir des seuls avis publiés.
          </p>
        ) : (
          <AdminField
            label="Motif du refus"
            required
            hint="Conservé avec l’avis. L’avis refusé n’est jamais affiché en boutique."
          >
            <textarea
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              rows={3}
              autoFocus
              placeholder="Ex. : propos injurieux, contenu sans rapport avec le produit"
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

export default AdminReviews;
