import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Calendar, CreditCard, Loader2, Plus, Search, Ticket, Trash2 } from 'lucide-react';
import { useGetCouponsQuery, useCreateCouponMutation, useDeleteCouponMutation } from '../../state/apiService';
import { Coupon } from '../../types';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import {
  ADMIN_ROW,
  AdminBadge,
  AdminButton,
  AdminDataPair,
  AdminField,
  AdminMobileCard,
  AdminMobileList,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminSearch,
  AdminStatCard,
  AdminStatGrid,
  AdminTable,
  AdminTd,
  AdminTh,
  AdminThead,
  AdminToolbar,
  INPUT,
} from '../../components/admin/ui';

/**
 * Codes promo.
 *
 * Réécrit sur le système de design commun (noir / blanc / gris) : l'ancienne
 * version empilait ses propres rayons (`rounded-[2.5rem]`), sa propre modale
 * animée et un `window.confirm` pour la suppression.
 *
 * Deux fonctions qui manquaient réellement ont été ajoutées :
 *  - le plafond d'utilisation (`maxUses`), jusqu'ici absent du formulaire alors
 *    que le type `Coupon` et la carte de progression l'attendaient ;
 *  - la pagination, absente alors que la liste peut grandir sans limite.
 */

const PAGE_SIZE = 10;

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
  const [formData, setFormData] = useState(emptyForm);

  const list = useMemo(() => coupons ?? [], [coupons]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((coupon) => coupon.code.toLowerCase().includes(needle));
  }, [list, search]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  /* Statistiques calculées sur les données réellement chargées. */
  const activeCount = list.filter((coupon) => {
    if (!coupon.isActive) return false;
    return !coupon.expiresAt || new Date(coupon.expiresAt).getTime() > Date.now();
  }).length;
  const totalUses = list.reduce((sum, coupon) => sum + Number(coupon.usedCount || 0), 0);
  const exhausted = list.filter((coupon) => coupon.maxUses && coupon.usedCount >= coupon.maxUses).length;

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

  const discountLabel = (coupon: Coupon) =>
    coupon.discountType === 'percentage' ? `${coupon.discountValue} %` : `${coupon.discountValue} DT`;

  const usageTone = (coupon: Coupon): 'neutral' | 'warning' | 'danger' | 'success' => {
    if (!coupon.isActive) return 'neutral';
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) return 'neutral';
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) return 'danger';
    if (coupon.maxUses && coupon.usedCount / coupon.maxUses >= 0.8) return 'warning';
    return 'success';
  };

  const statusLabel = (coupon: Coupon) => {
    if (!coupon.isActive) return 'Désactivé';
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) return 'Expiré';
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) return 'Épuisé';
    return 'Actif';
  };

  const renderActions = (coupon: Coupon) => (
    <button
      type="button"
      onClick={() => setToDelete(coupon)}
      className="inline-flex items-center justify-center rounded-xl p-2.5 text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
      aria-label={`Supprimer le code ${coupon.code}`}
    >
      <Trash2 className="h-4 w-4" aria-hidden="true" />
    </button>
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
      <div className="space-y-6 pb-12">
        {/* 1. Titre, description, action principale */}
        <AdminPageHeader
          title="Codes promo"
          description="Réductions appliquées au panier, avec leurs limites d’utilisation."
          actions={
            <AdminButton onClick={() => setIsFormOpen(true)} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              Nouveau code
            </AdminButton>
          }
        />

        {/* 2. Cartes de statistiques */}
        <AdminStatGrid>
          <AdminStatCard
            label="Codes au total"
            value={list.length}
            hint="Tous états confondus"
            icon={<Ticket className="h-4 w-4" aria-hidden="true" />}
          />
          <AdminStatCard label="Codes actifs" value={activeCount} hint="Utilisables aujourd’hui" tone="success" />
          <AdminStatCard
            label="Utilisations"
            value={totalUses}
            hint="Cumul sur tous les codes"
            icon={<CreditCard className="h-4 w-4" aria-hidden="true" />}
          />
          <AdminStatCard
            label="Codes épuisés"
            value={exhausted}
            hint={exhausted > 0 ? 'Plafond atteint' : 'Aucun plafond atteint'}
            tone={exhausted > 0 ? 'warning' : 'neutral'}
          />
        </AdminStatGrid>

        {/* 3. Recherche */}
        <AdminToolbar>
          <AdminSearch
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Rechercher un code…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher un code promo"
          />
        </AdminToolbar>

        {/* 4. Contenu */}
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-gray-100 bg-white">
            <AdminEmpty
              title={search ? 'Aucun code ne correspond' : 'Aucun code promo'}
              description={
                search
                  ? 'Essayez un autre code ou effacez la recherche.'
                  : 'Créez un code pour offrir une réduction en pourcentage ou en montant fixe.'
              }
              action={
                search ? undefined : (
                  <AdminButton onClick={() => setIsFormOpen(true)} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                    Nouveau code
                  </AdminButton>
                )
              }
            />
          </div>
        ) : (
          <>
            <AdminTable aria-label="Codes promo" className="hidden lg:block">
              <AdminThead>
                <tr>
                  <AdminTh>Code</AdminTh>
                  <AdminTh>Réduction</AdminTh>
                  <AdminTh>Conditions</AdminTh>
                  <AdminTh>Utilisation</AdminTh>
                  <AdminTh>Statut</AdminTh>
                  <AdminTh align="right">Actions</AdminTh>
                </tr>
              </AdminThead>
              <tbody>
                {visible.map((coupon) => (
                  <tr key={coupon._id} className={ADMIN_ROW}>
                    <AdminTd>
                      <span className="inline-block rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-black tracking-widest text-white">
                        {coupon.code}
                      </span>
                    </AdminTd>
                    <AdminTd>
                      <span className="text-sm font-black text-gray-900">{discountLabel(coupon)}</span>
                      <span className="block text-[10px] font-bold uppercase tracking-widest text-gray-400">
                        {coupon.discountType === 'percentage' ? 'Relatif' : 'Fixe'}
                      </span>
                    </AdminTd>
                    <AdminTd>
                      <p className="text-sm font-medium text-gray-700">
                        {coupon.minOrderValue > 0 ? `Dès ${coupon.minOrderValue} DT` : 'Sans minimum'}
                      </p>
                      <p className="flex items-center gap-1 text-xs text-gray-400">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        {coupon.expiresAt
                          ? `Jusqu’au ${new Date(coupon.expiresAt).toLocaleDateString('fr-FR')}`
                          : 'Sans échéance'}
                      </p>
                    </AdminTd>
                    <AdminTd>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-gray-800">
                          {coupon.usedCount}
                          {coupon.maxUses ? ` / ${coupon.maxUses}` : ''}
                        </span>
                        <span className="text-xs text-gray-400">{coupon.maxUses ? '' : 'utilisations'}</span>
                      </div>
                      <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="h-full bg-gray-900"
                          style={{
                            width: `${
                              coupon.maxUses
                                ? Math.min(100, Math.round((coupon.usedCount / coupon.maxUses) * 100))
                                : coupon.usedCount > 0
                                  ? 100
                                  : 0
                            }%`,
                          }}
                        />
                      </div>
                    </AdminTd>
                    <AdminTd>
                      <AdminBadge tone={usageTone(coupon)} dot>
                        {statusLabel(coupon)}
                      </AdminBadge>
                    </AdminTd>
                    <AdminTd align="right">{renderActions(coupon)}</AdminTd>
                  </tr>
                ))}
              </tbody>
            </AdminTable>

            <AdminMobileList>
              {visible.map((coupon) => (
                <AdminMobileCard
                  key={coupon._id}
                  title={coupon.code}
                  subtitle={discountLabel(coupon)}
                  badge={
                    <AdminBadge tone={usageTone(coupon)} dot>
                      {statusLabel(coupon)}
                    </AdminBadge>
                  }
                  actions={renderActions(coupon)}
                >
                  <AdminDataPair label="Condition">
                    {coupon.minOrderValue > 0 ? `Dès ${coupon.minOrderValue} DT` : 'Sans minimum'}
                  </AdminDataPair>
                  <AdminDataPair label="Utilisation">
                    {coupon.usedCount}
                    {coupon.maxUses ? ` / ${coupon.maxUses}` : ' utilisation(s)'}
                  </AdminDataPair>
                  <AdminDataPair label="Échéance">
                    {coupon.expiresAt ? new Date(coupon.expiresAt).toLocaleDateString('fr-FR') : 'Sans échéance'}
                  </AdminDataPair>
                </AdminMobileCard>
              ))}
            </AdminMobileList>
          </>
        )}

        {/* 5. Pagination */}
        {filtered.length > PAGE_SIZE && (
          <AdminPagination
            page={current}
            pages={pages}
            onPage={setPage}
            label={`${filtered.length} code(s) — page ${current} sur ${pages}`}
          />
        )}
      </div>

      {/* 5 bis. Formulaire en modale commune */}
      <AdminModal
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        size="lg"
        title="Nouveau code promo"
        description="Le code est appliqué au panier dès sa création."
        footer={
          <>
            <AdminButton variant="secondary" onClick={() => setIsFormOpen(false)} disabled={isCreating}>
              Annuler
            </AdminButton>
            <AdminButton type="submit" form="coupon-form" disabled={isCreating}>
              {isCreating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              Créer le code
            </AdminButton>
          </>
        }
      >
        <form id="coupon-form" onSubmit={handleCreate} className="space-y-4">
          <AdminField label="Code" htmlFor="coupon-code" required>
            <input
              id="coupon-code"
              type="text"
              required
              placeholder="ROOTPRONTO20"
              value={formData.code}
              onChange={(event) => setFormData({ ...formData, code: event.target.value.toUpperCase() })}
              className={`${INPUT} font-black tracking-widest`}
            />
          </AdminField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AdminField label="Type de réduction" htmlFor="coupon-type">
              <select
                id="coupon-type"
                value={formData.discountType}
                onChange={(event) =>
                  setFormData({ ...formData, discountType: event.target.value as 'percentage' | 'fixed' })
                }
                className={`${INPUT} cursor-pointer`}
              >
                <option value="percentage">Pourcentage (%)</option>
                <option value="fixed">Montant fixe (DT)</option>
              </select>
            </AdminField>
            <AdminField label="Valeur" htmlFor="coupon-value" required>
              <input
                id="coupon-value"
                type="number"
                required
                min={1}
                value={formData.discountValue || ''}
                onChange={(event) => setFormData({ ...formData, discountValue: Number(event.target.value) })}
                className={INPUT}
              />
            </AdminField>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AdminField label="Minimum de commande (DT)" htmlFor="coupon-min">
              <input
                id="coupon-min"
                type="number"
                min={0}
                value={formData.minOrderValue || ''}
                onChange={(event) => setFormData({ ...formData, minOrderValue: Number(event.target.value) })}
                className={INPUT}
              />
            </AdminField>
            <AdminField label="Plafond d’utilisation" htmlFor="coupon-max" hint="Laisser vide pour illimité.">
              <input
                id="coupon-max"
                type="number"
                min={1}
                placeholder="Illimité"
                value={formData.maxUses}
                onChange={(event) => setFormData({ ...formData, maxUses: event.target.value })}
                className={INPUT}
              />
            </AdminField>
          </div>

          <AdminField label="Fin de validité" htmlFor="coupon-expiry" hint="Laisser vide pour aucune échéance.">
            <input
              id="coupon-expiry"
              type="date"
              value={formData.expiresAt}
              onChange={(event) => setFormData({ ...formData, expiresAt: event.target.value })}
              className={INPUT}
            />
          </AdminField>
        </form>
      </AdminModal>

      {/* 5 ter. Confirmation de suppression en modale commune */}
      <AdminModal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        size="md"
        title="Supprimer ce code promo ?"
        description="Le code ne pourra plus être appliqué au panier. Les commandes passées ne changent pas."
        footer={
          <>
            <AdminButton variant="secondary" onClick={() => setToDelete(null)} disabled={isDeleting}>
              Annuler
            </AdminButton>
            <AdminButton variant="danger" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              Supprimer
            </AdminButton>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          Code concerné : <span className="font-black tracking-widest text-gray-900">{toDelete?.code}</span>
        </p>
      </AdminModal>
    </AdminShell>
  );
};

export default AdminCoupons;
