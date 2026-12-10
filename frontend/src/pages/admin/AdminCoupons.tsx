import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Copy,
  Loader2,
  Plus,
  Search,
  Ticket,
  Trash2,
} from 'lucide-react';
import { useGetCouponsQuery, useCreateCouponMutation, useDeleteCouponMutation } from '../../state/apiService';
import { Coupon } from '../../types';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import {
  STUDIO_INPUT,
  STUDIO_NUM,
  STUDIO_ROW,
  STUDIO_ROW_ACTION,
  StudioBadge,
  StudioButton,
  StudioHeader,
  StudioSearch,
  StudioStat,
  StudioStatGrid,
  StudioTable,
  StudioTd,
  StudioTh,
  StudioThead,
  StudioToolbar,
  type StudioTone,
} from '../../components/admin/ui';

/**
 * Codes promo — page pilote du langage visuel v2 (« atelier »).
 *
 * Ce que la v2 apporte par rapport à la version précédente :
 *  · titres en Lora (sérif éditorial) et interface en Inter, deux polices
 *    libres auto-hébergées — le contraste sérif/sans installe une hiérarchie
 *    visible sans jouer sur les tailles ;
 *  · échelle « encre » (gris bleuté) au lieu du noir pur : moins dur à l'œil,
 *    et la couleur reste réservée aux statuts ;
 *  · chiffres tabulaires alignés dans les colonnes, étiquettes en majuscules
 *    très espacées, filets d'un pixel ;
 *  · colonne « utilisation » en jauge fine au lieu d'une barre épaisse ;
 *  · action de ligne révélée au survol, dupliquage du code au clic ;
 *  · vue mobile en cartes avec le même vocabulaire.
 *
 * Aucune fonction perdue : recherche, statistiques, pagination, création et
 * suppression en modale restent identiques.
 */

const PAGE_SIZE = 8;

const emptyForm = {
  code: '',
  discountType: 'percentage' as 'percentage' | 'fixed',
  discountValue: 0,
  minOrderValue: 0,
  maxUses: '' as string,
  expiresAt: '',
};

const AdminCoupons: React.FC = () => {
  const { data: coupons, isLoading, isError, refetch } = useGetCouponsQuery();
  const [createCoupon, { isLoading: isCreating }] = useCreateCouponMutation();
  const [deleteCoupon, { isLoading: isDeleting }] = useDeleteCouponMutation();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Coupon | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [formData, setFormData] = useState(emptyForm);

  const list = coupons ?? [];

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((coupon) => coupon.code.toLowerCase().includes(needle));
  }, [list, search]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  /* Indicateurs calculés sur les données réellement chargées. */
  const activeCount = list.filter(
    (coupon) =>
      coupon.isActive && (!coupon.expiresAt || new Date(coupon.expiresAt).getTime() > Date.now()),
  ).length;
  const totalUses = list.reduce((sum, coupon) => sum + Number(coupon.usedCount || 0), 0);
  const exhausted = list.filter((coupon) => coupon.maxUses && coupon.usedCount >= coupon.maxUses).length;
  const bestCode = useMemo(() => {
    return [...list].sort((a, b) => Number(b.usedCount || 0) - Number(a.usedCount || 0))[0];
  }, [list]);

  const status = (coupon: Coupon): { label: string; tone: StudioTone } => {
    if (!coupon.isActive) return { label: 'Désactivé', tone: 'neutral' };
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now())
      return { label: 'Expiré', tone: 'neutral' };
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) return { label: 'Épuisé', tone: 'critical' };
    if (coupon.maxUses && coupon.usedCount / coupon.maxUses >= 0.8) return { label: 'Presque épuisé', tone: 'attention' };
    return { label: 'Actif', tone: 'positive' };
  };

  const usageRatio = (coupon: Coupon) =>
    coupon.maxUses ? Math.min(100, Math.round((coupon.usedCount / coupon.maxUses) * 100)) : coupon.usedCount > 0 ? 100 : 0;

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formData.code.trim() || !formData.discountValue) {
      toast.error('Le code et la valeur de réduction sont obligatoires.');
      return;
    }
    try {
      await createCoupon({
        code: formData.code.trim().toUpperCase(),
        discountType: formData.discountType,
        discountValue: Number(formData.discountValue),
        minOrderValue: Number(formData.minOrderValue) || 0,
        maxUses: formData.maxUses ? Number(formData.maxUses) : null,
        expiresAt: formData.expiresAt || null,
      }).unwrap();
      toast.success('Code promo créé.');
      setIsFormOpen(false);
      setFormData(emptyForm);
      setPage(1);
    } catch {
      toast.error('Le code promo n’a pas pu être créé.');
    }
  };

  const handleDelete = async () => {
    if (!toDelete?._id) return;
    try {
      await deleteCoupon(toDelete._id).unwrap();
      toast.success('Code promo supprimé.');
      setToDelete(null);
    } catch {
      toast.error('La suppression a échoué.');
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      toast.error('Copie impossible : sélectionnez le code à la main.');
    }
  };

  const discountLabel = (coupon: Coupon) =>
    coupon.discountType === 'percentage' ? `${coupon.discountValue} %` : `${coupon.discountValue} DT`;

  const renderRowAction = (coupon: Coupon) => (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => copyCode(coupon.code)}
        className={STUDIO_ROW_ACTION}
        aria-label={`Copier le code ${coupon.code}`}
        title="Copier le code"
      >
        {copied === coupon.code ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        onClick={() => setToDelete(coupon)}
        className={`${STUDIO_ROW_ACTION} hover:text-rose-600`}
        aria-label={`Supprimer le code ${coupon.code}`}
        title="Supprimer"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );

  if (isLoading) {
    return (
      <AdminShell>
        <AdminLoading label="Chargement des codes promo…" />
      </AdminShell>
    );
  }

  if (isError) {
    return (
      <AdminShell>
        <AdminError
          error={{
            message: 'Impossible de charger les codes promo.',
            hint: 'Vérifiez votre connexion puis réessayez.',
            retryable: true,
          }}
          onRetry={() => refetch()}
        />
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <div className="space-y-6 font-admin pb-14">
        {/* 1 · Titre, description, action principale */}
        <StudioHeader
          eyebrow="Boutique · Marketing"
          title="Codes promo"
          description="Réductions appliquées au panier, avec leurs limites d’utilisation et leur échéance."
          actions={
            <>
              <StudioButton
                variant="outline"
                onClick={() => refetch()}
                icon={<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
                className="hidden sm:inline-flex"
              >
                Actualiser
              </StudioButton>
              <StudioButton onClick={() => setIsFormOpen(true)} icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}>
                Nouveau code
              </StudioButton>
            </>
          }
        />

        {/* 2 · Indicateurs */}
        <StudioStatGrid>
          <StudioStat
            label="Codes créés"
            value={<span className={STUDIO_NUM}>{list.length}</span>}
            hint="Tous états confondus"
            icon={<Ticket className="h-4 w-4" aria-hidden="true" />}
          />
          <StudioStat
            label="Actifs aujourd’hui"
            value={<span className={STUDIO_NUM}>{activeCount}</span>}
            hint={activeCount === 1 ? '1 code utilisable' : `${activeCount} codes utilisables`}
            tone="positive"
            icon={<Check className="h-4 w-4" aria-hidden="true" />}
          />
          <StudioStat
            label="Utilisations cumulées"
            value={<span className={STUDIO_NUM}>{totalUses}</span>}
            hint={bestCode && bestCode.usedCount > 0 ? `Meilleur : ${bestCode.code}` : 'Aucune utilisation'}
            icon={<ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
          />
          <StudioStat
            label="Plafonds atteints"
            value={<span className={STUDIO_NUM}>{exhausted}</span>}
            hint={exhausted > 0 ? 'À réapprovisionner ou archiver' : 'Aucun code épuisé'}
            tone={exhausted > 0 ? 'attention' : 'neutral'}
            icon={<CalendarDays className="h-4 w-4" aria-hidden="true" />}
          />
        </StudioStatGrid>

        {/* 3 · Recherche */}
        <StudioToolbar>
          <StudioSearch
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Rechercher un code…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher un code promo"
          />
          <p className="shrink-0 text-[12px] text-ink-400">
            {filtered.length} code{filtered.length > 1 ? 's' : ''}
            {search ? ' correspondant' : ''}
          </p>
        </StudioToolbar>

        {/* 4 · Contenu */}
        {visible.length === 0 ? (
          <div className="rounded-[14px] border border-ink-100 bg-white">
            <AdminEmpty
              title={search ? 'Aucun code ne correspond' : 'Aucun code promo'}
              description={
                search
                  ? 'Essayez un autre code ou effacez la recherche.'
                  : 'Créez un code pour offrir une réduction en pourcentage ou en montant fixe.'
              }
              action={
                search ? undefined : (
                  <StudioButton onClick={() => setIsFormOpen(true)} icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}>
                    Nouveau code
                  </StudioButton>
                )
              }
            />
          </div>
        ) : (
          <>
            <StudioTable aria-label="Codes promo" className="hidden lg:block">
              <StudioThead>
                <tr>
                  <StudioTh>Code</StudioTh>
                  <StudioTh>Réduction</StudioTh>
                  <StudioTh>Conditions</StudioTh>
                  <StudioTh>Utilisation</StudioTh>
                  <StudioTh>Statut</StudioTh>
                  <StudioTh align="right">Actions</StudioTh>
                </tr>
              </StudioThead>
              <tbody>
                {visible.map((coupon) => {
                  const state = status(coupon);
                  return (
                    <tr key={coupon._id} className={STUDIO_ROW}>
                      <StudioTd>
                        <button
                          type="button"
                          onClick={() => copyCode(coupon.code)}
                          className="group/code inline-flex items-center gap-2 rounded-md text-left"
                          title="Copier le code"
                        >
                          <span className="font-admin text-[13px] font-semibold tracking-[0.09em] text-ink-950">
                            {coupon.code}
                          </span>
                          <Copy
                            className="h-3 w-3 text-ink-200 opacity-0 transition-opacity group-hover/code:opacity-100"
                            aria-hidden="true"
                          />
                        </button>
                      </StudioTd>
                      <StudioTd>
                        <span className="font-display text-[15px] text-ink-950">{discountLabel(coupon)}</span>
                        <span className="ml-1.5 text-[11px] text-ink-400">
                          {coupon.discountType === 'percentage' ? 'relatif' : 'fixe'}
                        </span>
                      </StudioTd>
                      <StudioTd>
                        <p className="text-[13px] text-ink-700">
                          {coupon.minOrderValue > 0 ? `Dès ${coupon.minOrderValue} DT` : 'Sans minimum'}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-ink-400">
                          <CalendarDays className="h-3 w-3" aria-hidden="true" />
                          {coupon.expiresAt
                            ? `Jusqu’au ${new Date(coupon.expiresAt).toLocaleDateString('fr-FR')}`
                            : 'Sans échéance'}
                        </p>
                      </StudioTd>
                      <StudioTd>
                        <div className="flex items-baseline gap-1">
                          <span className={`text-[13px] font-semibold text-ink-900 ${STUDIO_NUM}`}>
                            {coupon.usedCount}
                          </span>
                          <span className="text-[11.5px] text-ink-400">
                            {coupon.maxUses ? `/ ${coupon.maxUses}` : 'utilisations'}
                          </span>
                        </div>
                        <div className="mt-1.5 h-[3px] w-24 overflow-hidden rounded-full bg-ink-100">
                          <div
                            className={`h-full rounded-full transition-all ${
                              state.tone === 'critical'
                                ? 'bg-rose-400'
                                : state.tone === 'attention'
                                  ? 'bg-amber-400'
                                  : 'bg-ink-900'
                            }`}
                            style={{ width: `${usageRatio(coupon)}%` }}
                          />
                        </div>
                      </StudioTd>
                      <StudioTd>
                        <StudioBadge tone={state.tone} dot>
                          {state.label}
                        </StudioBadge>
                      </StudioTd>
                      <StudioTd align="right">{renderRowAction(coupon)}</StudioTd>
                    </tr>
                  );
                })}
              </tbody>
            </StudioTable>

            {/* Cartes sur téléphone : même vocabulaire, mise en page verticale */}
            <div className="space-y-2.5 lg:hidden">
              {visible.map((coupon) => {
                const state = status(coupon);
                return (
                  <div key={coupon._id} className="rounded-[14px] border border-ink-100 bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold tracking-[0.09em] text-ink-950">{coupon.code}</p>
                        <p className="mt-0.5 font-display text-[15px] text-ink-700">{discountLabel(coupon)}</p>
                      </div>
                      <StudioBadge tone={state.tone} dot>
                        {state.label}
                      </StudioBadge>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-ink-100 pt-3" data-layout="value-pair">
                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">Condition</dt>
                        <dd className="mt-0.5 text-[12.5px] text-ink-700">
                          {coupon.minOrderValue > 0 ? `Dès ${coupon.minOrderValue} DT` : 'Sans minimum'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">Utilisation</dt>
                        <dd className="mt-0.5 text-[12.5px] text-ink-700">
                          {coupon.usedCount}
                          {coupon.maxUses ? ` / ${coupon.maxUses}` : ''}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex items-center justify-between border-t border-ink-100 pt-2.5">
                      <p className="flex items-center gap-1 text-[11.5px] text-ink-400">
                        <CalendarDays className="h-3 w-3" aria-hidden="true" />
                        {coupon.expiresAt
                          ? new Date(coupon.expiresAt).toLocaleDateString('fr-FR')
                          : 'Sans échéance'}
                      </p>
                      {renderRowAction(coupon)}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* 5 · Pagination */}
        {filtered.length > PAGE_SIZE && (
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-[12px] text-ink-400">
              {filtered.length} code{filtered.length > 1 ? 's' : ''} — page {current} sur {pages}
            </p>
            <div className="flex items-center gap-2">
              <StudioButton
                size="sm"
                variant="outline"
                disabled={current <= 1}
                onClick={() => setPage(current - 1)}
              >
                Précédent
              </StudioButton>
              {Array.from({ length: pages }, (_, index) => index + 1).map((number) => (
                <button
                  key={number}
                  type="button"
                  onClick={() => setPage(number)}
                  aria-current={number === current ? 'page' : undefined}
                  className={`h-8 min-w-8 rounded-lg px-2 text-[12px] font-semibold transition-colors ${
                    number === current
                      ? 'bg-ink-950 text-white'
                      : 'text-ink-500 hover:bg-ink-50 hover:text-ink-900'
                  }`}
                >
                  {number}
                </button>
              ))}
              <StudioButton
                size="sm"
                variant="outline"
                disabled={current >= pages}
                onClick={() => setPage(current + 1)}
              >
                Suivant
              </StudioButton>
            </div>
          </div>
        )}
      </div>

      {/* Formulaire — modale du design system commun, champs v2 */}
      <StudioModal
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        eyebrow="Marketing"
        title="Nouveau code promo"
        description="Le code est applicable au panier dès sa création."
        footer={
          <>
            <StudioButton variant="quiet" onClick={() => setIsFormOpen(false)} disabled={isCreating}>
              Annuler
            </StudioButton>
            <StudioButton type="submit" form="coupon-form" disabled={isCreating}>
              {isCreating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
              Créer le code
            </StudioButton>
          </>
        }
      >
        <form id="coupon-form" onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="coupon-code" className="mb-1.5 block text-[11px] font-semibold text-ink-500">
              Code <span className="text-rose-500">*</span>
            </label>
            <input
              id="coupon-code"
              type="text"
              required
              placeholder="ROOTPRONTO20"
              value={formData.code}
              onChange={(event) => setFormData({ ...formData, code: event.target.value.toUpperCase() })}
              className={`${STUDIO_INPUT} font-semibold tracking-[0.12em]`}
            />
            <p className="mt-1 text-[11.5px] text-ink-400">En majuscules, sans espace. Visible par les clients.</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="coupon-type" className="mb-1.5 block text-[11px] font-semibold text-ink-500">
                Type de réduction
              </label>
              <select
                id="coupon-type"
                value={formData.discountType}
                onChange={(event) =>
                  setFormData({ ...formData, discountType: event.target.value as 'percentage' | 'fixed' })
                }
                className={`${STUDIO_INPUT} cursor-pointer`}
              >
                <option value="percentage">Pourcentage (%)</option>
                <option value="fixed">Montant fixe (DT)</option>
              </select>
            </div>
            <div>
              <label htmlFor="coupon-value" className="mb-1.5 block text-[11px] font-semibold text-ink-500">
                Valeur <span className="text-rose-500">*</span>
              </label>
              <input
                id="coupon-value"
                type="number"
                required
                min={1}
                value={formData.discountValue || ''}
                onChange={(event) => setFormData({ ...formData, discountValue: Number(event.target.value) })}
                className={STUDIO_INPUT}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="coupon-min" className="mb-1.5 block text-[11px] font-semibold text-ink-500">
                Minimum de commande (DT)
              </label>
              <input
                id="coupon-min"
                type="number"
                min={0}
                value={formData.minOrderValue || ''}
                onChange={(event) => setFormData({ ...formData, minOrderValue: Number(event.target.value) })}
                className={STUDIO_INPUT}
              />
            </div>
            <div>
              <label htmlFor="coupon-max" className="mb-1.5 block text-[11px] font-semibold text-ink-500">
                Plafond d’utilisation
              </label>
              <input
                id="coupon-max"
                type="number"
                min={1}
                placeholder="Illimité"
                value={formData.maxUses}
                onChange={(event) => setFormData({ ...formData, maxUses: event.target.value })}
                className={STUDIO_INPUT}
              />
            </div>
          </div>

          <div>
            <label htmlFor="coupon-expiry" className="mb-1.5 block text-[11px] font-semibold text-ink-500">
              Fin de validité
            </label>
            <input
              id="coupon-expiry"
              type="date"
              value={formData.expiresAt}
              onChange={(event) => setFormData({ ...formData, expiresAt: event.target.value })}
              className={STUDIO_INPUT}
            />
            <p className="mt-1 text-[11.5px] text-ink-400">Laisser vide pour aucune échéance.</p>
          </div>
        </form>
      </StudioModal>

      {/* Confirmation de suppression */}
      <StudioModal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="Supprimer ce code promo ?"
        description="Le code ne pourra plus être appliqué au panier. Les commandes déjà passées ne changent pas."
        footer={
          <>
            <StudioButton variant="quiet" onClick={() => setToDelete(null)} disabled={isDeleting}>
              Annuler
            </StudioButton>
            <StudioButton variant="danger" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
              Supprimer définitivement
            </StudioButton>
          </>
        }
      >
        <div className="rounded-[10px] border border-ink-100 bg-ink-50/60 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">Code concerné</p>
          <p className="mt-1 font-admin text-[15px] font-semibold tracking-[0.1em] text-ink-950">{toDelete?.code}</p>
        </div>
      </StudioModal>
    </AdminShell>
  );
};

/* ── Modale v2 : même structure que `AdminModal`, finition plus sobre ───── */

const StudioModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, eyebrow, description, children, footer }) => {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div className="absolute inset-0 bg-ink-950/35 backdrop-blur-[2px]" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className="relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[18px] bg-white shadow-[0_24px_64px_-24px_rgba(11,15,19,0.45)] sm:max-w-lg sm:rounded-[16px]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4">
          <div className="min-w-0">
            {eyebrow && <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">{eyebrow}</p>}
            <h2 className="mt-1 font-display text-[19px] leading-tight text-ink-950">{title}</h2>
            {description && <p className="mt-1 text-[12.5px] leading-relaxed text-ink-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="shrink-0 rounded-lg p-1.5 text-ink-300 transition-colors hover:bg-ink-50 hover:text-ink-900"
          >
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-ink-100 bg-ink-50/40 px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminCoupons;
