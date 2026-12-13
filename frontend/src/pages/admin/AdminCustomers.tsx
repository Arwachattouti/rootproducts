import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Eye, Lock, Mail, MapPin, Search, Trash2, Unlock } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useGetAllUsersQuery, useUpdateUserMutation, useDeleteUserMutation } from '../../state/apiService';
import { User } from '../../types';
import { csvFileName, downloadCsv, nextSort, sortRows, toCsv } from '../../utils/tableTools';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
import {
  ADMIN_ROW,
  STUDIO_ROW_ACTION,
  AdminSortableTh,
  StudioBadge,
  StudioButton,
  StudioHeader,
  StudioSearch,
  StudioSelect,
  StudioStat,
  StudioStatGrid,
  StudioTable,
  StudioTd,
  StudioTh,
  StudioThead,
  StudioToolbar,
  StudioModal,
} from '../../components/admin/ui';

/**
 * Annuaire clients — généralisation du langage visuel validé sur « Codes promo ».
 *
 * La structure de l'écran est inchangée (titre + export, recherche, liste,
 * fiche détaillée) ; seuls le vocabulaire visuel et deux défauts le sont :
 *  · la suppression passait par `window.confirm` → modale commune ;
 *  · les actions de ligne étaient colorées (ambre/vert/rouge) → icônes
 *    neutres, la couleur restant réservée aux statuts.
 */

const initials = (customer: User) =>
  `${customer.firstName?.[0] || ''}${customer.lastName?.[0] || ''}`.toUpperCase() || '?';

const fullName = (customer: User) =>
  `${customer.firstName || ''} ${customer.lastName || ''}`.trim() || 'Client sans nom';

const AdminCustomers: React.FC = () => {
  const { data: customers = [], isLoading, error, refetch } = useGetAllUsersQuery();
  const [updateUser] = useUpdateUserMutation();
  const [deleteUser, { isLoading: isDeleting }] = useDeleteUserMutation();

  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<User | null>(null);
  const [toDelete, setToDelete] = useState<User | null>(null);

  // P2-4 : tri par colonne (nom, e-mail, inscription, état).
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const handleSort = (column: string) => setSort((current) => nextSort(current, column));

  const filteredCustomers = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    const filtered = customers.filter((customer) => {
      const haystack = `${customer.firstName || ''} ${customer.lastName || ''} ${customer.email || ''}`.toLowerCase();
      const matchesSearch = !needle || haystack.includes(needle);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? Boolean(customer.isActive) : !customer.isActive);
      return matchesSearch && matchesStatus;
    });
    if (!sort) return filtered;
    // Le nom est composé : on trie sur une clé calculée, sans dénaturer l'objet.
    const key = sort.key === 'name' ? 'fullName' : sort.key;
    const rows = filtered.map((customer) => ({ ...customer, fullName: fullName(customer) }));
    return sortRows(rows, key, sort.direction);
  }, [customers, searchTerm, statusFilter, sort]);

  /* Indicateurs calculés sur les données réellement chargées. */
  const activeCount = customers.filter((customer) => customer.isActive).length;
  const blockedCount = customers.length - activeCount;
  const newThisMonth = customers.filter((customer) => {
    if (!customer.createdAt) return false;
    const created = new Date(customer.createdAt);
    const now = new Date();
    return created.getMonth() === now.getMonth() && created.getFullYear() === now.getFullYear();
  }).length;

  const handleToggleStatus = async (customer: User) => {
    const userId = customer._id || customer.id;
    if (!userId) {
      toast.error('Identifiant du client introuvable.');
      return;
    }
    try {
      await updateUser({ id: userId, isActive: !customer.isActive }).unwrap();
      toast.success(customer.isActive ? 'Compte bloqué.' : 'Compte réactivé.');
    } catch {
      toast.error('La mise à jour du compte a échoué.');
    }
  };

  const handleDelete = async () => {
    const userId = toDelete?._id || toDelete?.id;
    if (!userId) return;
    try {
      await deleteUser(userId).unwrap();
      toast.success('Client supprimé.');
      setToDelete(null);
    } catch {
      toast.error('La suppression a échoué.');
    }
  };

  // P2-4 : export CSV de ce que l'admin voit (filtres et tri appliqués),
  // via l'utilitaire partagé et testé — plus de code d'export par écran.
  const exportCustomers = () => {
    const csv = toCsv(filteredCustomers, [
      { header: 'ID', value: (customer) => customer._id || customer.id || '' },
      { header: 'Nom complet', value: (customer) => fullName(customer) },
      { header: 'Email', value: (customer) => customer.email || '' },
      { header: 'Ville', value: (customer) => customer.address?.city || '' },
      { header: 'Statut', value: (customer) => (customer.isActive ? 'Actif' : 'Bloqué') },
      { header: 'Inscription', value: (customer) => (customer.createdAt ? new Date(customer.createdAt).toLocaleDateString('fr-FR') : '') },
    ]);
    downloadCsv(csv, csvFileName('clients'));
  };

  const rowActions = (customer: User) => {
    const userId = customer._id || customer.id;
    return (
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={() => setSelectedCustomer(customer)}
          className={STUDIO_ROW_ACTION}
          aria-label={`Ouvrir la fiche de ${fullName(customer)}`}
          title="Voir la fiche"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => handleToggleStatus(customer)}
          className={STUDIO_ROW_ACTION}
          aria-label={customer.isActive ? `Bloquer ${fullName(customer)}` : `Réactiver ${fullName(customer)}`}
          title={customer.isActive ? 'Bloquer le compte' : 'Réactiver le compte'}
        >
          {customer.isActive ? <Lock className="h-3.5 w-3.5" aria-hidden="true" /> : <Unlock className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>
        <button
          type="button"
          onClick={() => userId && setToDelete(customer)}
          className={`${STUDIO_ROW_ACTION} hover:text-rose-600`}
          aria-label={`Supprimer ${fullName(customer)}`}
          title="Supprimer"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  };

  if (isLoading) {
    return (
      <AdminShell>
        <AdminLoading label="Chargement des clients…" />
      </AdminShell>
    );
  }

  if (error) {
    return (
      <AdminShell>
        <AdminError
          error={{
            message: 'Impossible de charger la liste des clients.',
            hint: 'Vérifiez votre session, puis réessayez.',
            retryable: true,
          }}
          onRetry={() => refetch()}
        />
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <div className="space-y-6 pb-14">
        {/* 1 · Titre, description, action principale */}
        <StudioHeader
          eyebrow="Relation client"
          title="Annuaire clients"
          description="Comptes enregistrés, accès et coordonnées. Bloquer un compte le déconnecte sans effacer son historique."
          actions={
            <StudioButton
              variant="outline"
              onClick={exportCustomers}
              icon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Exporter en CSV
            </StudioButton>
          }
        />

        {/* 2 · Indicateurs */}
        <StudioStatGrid>
          <StudioStat label="Clients" value={customers.length} hint="Comptes enregistrés" />
          <StudioStat label="Comptes actifs" value={activeCount} tone="positive" hint="Peuvent commander" />
          <StudioStat
            label="Comptes bloqués"
            value={blockedCount}
            tone={blockedCount > 0 ? 'attention' : 'neutral'}
            hint={blockedCount > 0 ? 'Accès suspendu' : 'Aucun compte suspendu'}
          />
          <StudioStat label="Inscriptions ce mois" value={newThisMonth} hint="Créées depuis le 1er" />
        </StudioStatGrid>

        {/* 3 · Recherche et filtres */}
        <StudioToolbar>
          <StudioSearch
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Nom, prénom ou e-mail…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher un client"
          />
          <StudioSelect
            label="Filtrer par état du compte"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as 'all' | 'active' | 'inactive')}
            options={[
              { value: 'all', label: 'Tous les comptes' },
              { value: 'active', label: 'Actifs uniquement' },
              { value: 'inactive', label: 'Bloqués uniquement' },
            ]}
          />
        </StudioToolbar>

        {/* 4 · Contenu */}
        {filteredCustomers.length === 0 ? (
          <div className="rounded-[14px] border border-ink-100 bg-white">
            <AdminEmpty
              title={searchTerm ? 'Aucun client ne correspond' : 'Aucun client'}
              description={
                searchTerm
                  ? 'Essayez un autre nom, ou effacez la recherche.'
                  : 'Les comptes créés depuis la boutique apparaîtront ici.'
              }
            />
          </div>
        ) : (
          <>
            <StudioTable aria-label="Annuaire clients" className="hidden lg:block">
              <StudioThead>
                <tr>
                  <AdminSortableTh column="name" sort={sort} onSort={handleSort}>Client</AdminSortableTh>
                  <AdminSortableTh column="email" sort={sort} onSort={handleSort}>Contact</AdminSortableTh>
                  <AdminSortableTh column="createdAt" sort={sort} onSort={handleSort}>Inscription</AdminSortableTh>
                  <AdminSortableTh column="isActive" sort={sort} onSort={handleSort}>État</AdminSortableTh>
                  <StudioTh align="right">Actions</StudioTh>
                </tr>
              </StudioThead>
              <tbody>
                {filteredCustomers.map((customer) => {
                  const userId = customer._id || customer.id;
                  return (
                    <tr key={userId} className={ADMIN_ROW}>
                      <StudioTd>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-ink-950 text-[11px] font-semibold tracking-wide text-white">
                            {initials(customer)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-ink-950">{fullName(customer)}</p>
                            <p className="truncate text-[11.5px] text-ink-400">
                              {customer.address?.city || 'Ville non renseignée'}
                            </p>
                          </div>
                        </div>
                      </StudioTd>
                      <StudioTd>
                        <p className="flex items-center gap-1.5 truncate text-[12.5px] text-ink-700">
                          <Mail className="h-3 w-3 shrink-0 text-ink-300" aria-hidden="true" />
                          {customer.email || '—'}
                        </p>
                      </StudioTd>
                      <StudioTd className="text-[12.5px] text-ink-500">
                        {customer.createdAt
                          ? new Date(customer.createdAt).toLocaleDateString('fr-FR', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </StudioTd>
                      <StudioTd>
                        <StudioBadge tone={customer.isActive ? 'positive' : 'critical'} dot>
                          {customer.isActive ? 'Actif' : 'Bloqué'}
                        </StudioBadge>
                      </StudioTd>
                      <StudioTd align="right">{rowActions(customer)}</StudioTd>
                    </tr>
                  );
                })}
              </tbody>
            </StudioTable>

            {/* Cartes sur téléphone */}
            <div className="space-y-2.5 lg:hidden">
              {filteredCustomers.map((customer) => {
                const userId = customer._id || customer.id;
                return (
                  <div key={userId} className="rounded-[14px] border border-ink-100 bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-ink-950 text-[11px] font-semibold text-white">
                          {initials(customer)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-ink-950">{fullName(customer)}</p>
                          <p className="truncate text-[11.5px] text-ink-400">{customer.email || '—'}</p>
                        </div>
                      </div>
                      <StudioBadge tone={customer.isActive ? 'positive' : 'critical'} dot>
                        {customer.isActive ? 'Actif' : 'Bloqué'}
                      </StudioBadge>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-ink-100 pt-2.5">
                      <p className="flex items-center gap-1 text-[11.5px] text-ink-400">
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        {customer.address?.city || 'Ville non renseignée'}
                      </p>
                      {rowActions(customer)}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-[12px] text-ink-400">
              {filteredCustomers.length} résultat{filteredCustomers.length > 1 ? 's' : ''} sur {customers.length} compte
              {customers.length > 1 ? 's' : ''}
            </p>
          </>
        )}
      </div>

      {/* Fiche client en modale commune */}
      <StudioModal
        open={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        eyebrow="Fiche client"
        title={selectedCustomer ? fullName(selectedCustomer) : ''}
        description={selectedCustomer?.email}
        footer={
          <>
            <StudioButton variant="quiet" onClick={() => setSelectedCustomer(null)}>
              Fermer
            </StudioButton>
            {selectedCustomer && (
              <StudioButton
                variant="outline"
                onClick={() => {
                  handleToggleStatus(selectedCustomer);
                  setSelectedCustomer(null);
                }}
                icon={
                  selectedCustomer.isActive ? (
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                }
              >
                {selectedCustomer.isActive ? 'Bloquer l’accès' : 'Réactiver l’accès'}
              </StudioButton>
            )}
          </>
        }
      >
        {selectedCustomer && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-ink-950 font-display text-[19px] text-white">
                {initials(selectedCustomer)}
              </span>
              <div className="min-w-0">
                <StudioBadge tone={selectedCustomer.isActive ? 'positive' : 'critical'} dot>
                  {selectedCustomer.isActive ? 'Compte actif' : 'Compte bloqué'}
                </StudioBadge>
                <p className="mt-1.5 text-[11.5px] text-ink-400">
                  Inscrit le{' '}
                  {selectedCustomer.createdAt
                    ? new Date(selectedCustomer.createdAt).toLocaleDateString('fr-FR', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })
                    : '—'}
                </p>
              </div>
            </div>

            <dl className="divide-y divide-ink-100 overflow-hidden rounded-[10px] border border-ink-100">
              <div className="flex items-baseline justify-between gap-4 px-4 py-3">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">E-mail</dt>
                <dd className="truncate text-[12.5px] font-medium text-ink-800">{selectedCustomer.email || '—'}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 px-4 py-3">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">Téléphone</dt>
                <dd className="text-[12.5px] font-medium text-ink-800">{selectedCustomer.phone || 'Non renseigné'}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 px-4 py-3">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">Ville</dt>
                <dd className="text-[12.5px] font-medium text-ink-800">
                  {selectedCustomer.address?.city || 'Non renseignée'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 px-4 py-3">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">Rôle</dt>
                <dd className="text-[12.5px] font-medium text-ink-800">{selectedCustomer.role || 'client'}</dd>
              </div>
            </dl>

            <p className="rounded-[10px] bg-ink-50/70 px-4 py-3 text-[12px] leading-relaxed text-ink-500">
              Bloquer un compte empêche la connexion sans supprimer l’historique des commandes. La suppression est
              définitive et disponible depuis la liste.
            </p>
          </div>
        )}
      </StudioModal>

      {/* Confirmation de suppression */}
      <StudioModal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="Supprimer ce client ?"
        description="Le compte et ses accès seront supprimés. Les commandes déjà passées restent dans l’historique de vente."
        footer={
          <>
            <StudioButton variant="quiet" onClick={() => setToDelete(null)} disabled={isDeleting}>
              Annuler
            </StudioButton>
            <StudioButton variant="danger" onClick={handleDelete} disabled={isDeleting}>
              Supprimer définitivement
            </StudioButton>
          </>
        }
      >
        <div className="rounded-[10px] border border-ink-100 bg-ink-50/60 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">Compte concerné</p>
          <p className="mt-1 text-[13px] font-semibold text-ink-950">
            {toDelete ? fullName(toDelete) : ''} · {toDelete?.email}
          </p>
        </div>
      </StudioModal>
    </AdminShell>
  );
};

export default AdminCustomers;
