import { getApiErrorMessage } from '../../utils/apiError';
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty } from '../../components/admin/AdminState';
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminField,
  AdminModal,
  AdminPageHeader,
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
  INPUT,
  SURFACE,
} from '../../components/admin/ui';
import {
  useCreateProducerMutation,
  useDeleteProducerMutation,
  useGetAdminProducersQuery,
  useGetProductsQuery,
  useUpdateProducerMutation,
} from '../../state/apiService';
import type { Producer, ProducerPayload } from '../../types';

const EMPTY: ProducerPayload = {
  name: '',
  locality: '',
  specialty: '',
  history: '',
  season: '',
  photoUrl: '',
  photoAlt: '',
  contactEmail: '',
  contactPublic: false,
  status: 'draft',
  displayOrder: 0,
  productIds: [],
};

const toForm = (producer: Producer): ProducerPayload => ({
  slug: producer.slug,
  name: producer.name,
  locality: producer.locality,
  specialty: producer.specialty,
  history: producer.history,
  season: producer.season || '',
  photoUrl: producer.photoUrl || '',
  photoAlt: producer.photoAlt || '',
  contactEmail: producer.contactEmail || '',
  contactPublic: Boolean(producer.contactPublic),
  status: producer.status,
  displayOrder: producer.displayOrder ?? 0,
  productIds: producer.productIds || [],
});

/**
 * Administration des producteurs partenaires.
 *
 * La base de données est la seule source : créer ici un producteur le rend
 * visible dans /producteurs, le dépublier (statut « brouillon ») le retire du
 * site sans le supprimer. Les produits associés sont choisis dans le catalogue
 * réel — aucun prix ni stock n'est recopié côté producteur.
 *
 * Mise en page harmonisée avec le reste du back-office : en-tête, cartes de
 * statistiques, barre de recherche, tableau (cartes sur téléphone), une seule
 * modale pour le formulaire et la confirmation de suppression.
 */
const AdminProducers: React.FC = () => {
  const { data: producers = [], isLoading } = useGetAdminProducersQuery();
  const { data: products = [] } = useGetProductsQuery();
  const [createProducer, { isLoading: isCreating }] = useCreateProducerMutation();
  const [updateProducer, { isLoading: isUpdating }] = useUpdateProducerMutation();
  const [deleteProducer] = useDeleteProducerMutation();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [editing, setEditing] = useState<string | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState<ProducerPayload>(EMPTY);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [toDelete, setToDelete] = useState<Producer | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 6000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return producers.filter((producer) => {
      const matchesStatus = statusFilter === 'all' || producer.status === statusFilter;
      if (!matchesStatus) return false;
      if (!term) return true;
      return [producer.name, producer.locality, producer.specialty, producer.slug]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [producers, search, statusFilter]);

  const openNew = () => {
    setForm(EMPTY);
    setEditing(null);
    setIsNew(true);
    setFeedback(null);
  };

  const openEdit = (producer: Producer) => {
    setForm(toForm(producer));
    setEditing(producer.id);
    setIsNew(false);
    setFeedback(null);
  };

  const closePanel = () => {
    setEditing(null);
    setIsNew(false);
    setForm(EMPTY);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload: ProducerPayload = {
      ...form,
      season: form.season || null,
      photoUrl: form.photoUrl || null,
      photoAlt: form.photoAlt || null,
      contactEmail: form.contactEmail || null,
      displayOrder: Number(form.displayOrder) || 0,
    };
    try {
      if (isNew) {
        await createProducer(payload).unwrap();
        setFeedback({ type: 'ok', text: 'Producteur créé.' });
      } else if (editing) {
        await updateProducer({ id: editing, patch: payload }).unwrap();
        setFeedback({ type: 'ok', text: 'Producteur enregistré.' });
      }
      closePanel();
    } catch (error) {
      setFeedback({ type: 'error', text: getApiErrorMessage(error, 'Enregistrement impossible.') });
    }
  };

  const toggleStatus = async (producer: Producer) => {
    try {
      await updateProducer({
        id: producer.id,
        patch: { status: producer.status === 'published' ? 'draft' : 'published' },
      }).unwrap();
      setFeedback({
        type: 'ok',
        text: producer.status === 'published' ? 'Producteur retiré du site.' : 'Producteur publié.',
      });
    } catch (error) {
      setFeedback({ type: 'error', text: getApiErrorMessage(error, 'Changement de statut impossible.') });
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteProducer(toDelete.id).unwrap();
      setFeedback({ type: 'ok', text: 'Producteur supprimé.' });
      setToDelete(null);
    } catch (error) {
      setFeedback({ type: 'error', text: getApiErrorMessage(error, 'Suppression impossible.') });
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const toggleProduct = (productId: string) => {
    const current = form.productIds || [];
    setForm({
      ...form,
      productIds: current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId],
    });
  };

  const busy = isCreating || isUpdating;
  const panelOpen = isNew || Boolean(editing);
  const published = producers.filter((producer) => producer.status === 'published').length;
  const drafts = producers.length - published;
  const linkedProducts = new Set(producers.flatMap((producer) => producer.productIds || [])).size;

  const actions = (producer: Producer) => (
    <div className="flex flex-wrap justify-end gap-2">
      <button
        type="button"
        onClick={() => toggleStatus(producer)}
        className={ADMIN_ICON_BUTTON}
        aria-label={producer.status === 'published' ? 'Dépublier' : 'Publier'}
        title={producer.status === 'published' ? 'Dépublier' : 'Publier'}
      >
        {producer.status === 'published' ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        onClick={() => openEdit(producer)}
        className={ADMIN_ICON_BUTTON}
        aria-label="Modifier"
        title="Modifier"
      >
        <Pencil className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => setToDelete(producer)}
        className={`${ADMIN_ICON_BUTTON} hover:bg-rose-600`}
        aria-label="Supprimer"
        title="Supprimer"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader
          title="Producteurs partenaires"
          description="Publier, dépublier et relier les produits réels du catalogue."
          actions={
            <AdminButton onClick={openNew} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              Nouveau producteur
            </AdminButton>
          }
        />

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
              feedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <p className="flex-1 font-medium">{feedback.text}</p>
          </div>
        )}

        <AdminStatGrid>
          <AdminStatCard label="Producteurs" value={producers.length} hint="Portraits enregistrés" />
          <AdminStatCard label="Publiés" value={published} hint="Visibles sur /producteurs" tone="success" />
          <AdminStatCard label="Brouillons" value={drafts} hint="Invisibles côté public" tone={drafts > 0 ? 'warning' : 'neutral'} />
          <AdminStatCard label="Produits reliés" value={linkedProducts} hint="Sur le catalogue réel" />
        </AdminStatGrid>

        <AdminToolbar>
          <AdminSearch
            value={search}
            onChange={setSearch}
            placeholder="Nom, localité, savoir-faire…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher un producteur"
          />
          <AdminSelect
            label="Filtrer par statut"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
          >
            <option value="all">Tous les statuts</option>
            <option value="published">Publiés</option>
            <option value="draft">Brouillons</option>
          </AdminSelect>
        </AdminToolbar>

        {isLoading ? (
          <AdminCard flush>
            <p className="p-10 text-center text-sm text-gray-500" role="status">
              Chargement des producteurs…
            </p>
          </AdminCard>
        ) : filtered.length === 0 ? (
          <AdminCard flush>
            <AdminEmpty
              title={producers.length === 0 ? 'Aucun producteur pour le moment' : 'Aucun producteur ne correspond'}
              description={
                producers.length === 0
                  ? 'Créez le premier portrait : il apparaîtra sur /producteurs une fois publié.'
                  : 'Effacez la recherche ou changez de filtre.'
              }
              action={
                <AdminButton onClick={openNew} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                  Nouveau producteur
                </AdminButton>
              }
            />
          </AdminCard>
        ) : (
          <>
            <div className="space-y-3 lg:hidden">
              {filtered.map((producer) => (
                <div key={producer.id} className={`${SURFACE} p-4`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-gray-900">{producer.name}</p>
                      <p className="text-xs text-gray-400">{producer.locality}</p>
                    </div>
                    <AdminBadge tone={producer.status === 'published' ? 'success' : 'neutral'} dot>
                      {producer.status === 'published' ? 'Publié' : 'Brouillon'}
                    </AdminBadge>
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    {producer.specialty} · {producer.productIds?.length || 0} produit(s)
                  </p>
                  <div className="mt-3 flex justify-end border-t border-gray-50 pt-3">{actions(producer)}</div>
                </div>
              ))}
            </div>

            <div className="hidden lg:block">
              <AdminTable aria-label="Producteurs partenaires">
                <AdminThead>
                  <tr>
                    <AdminTh>Producteur</AdminTh>
                    <AdminTh>Localité</AdminTh>
                    <AdminTh>Savoir-faire</AdminTh>
                    <AdminTh>Produits</AdminTh>
                    <AdminTh>Statut</AdminTh>
                    <AdminTh align="right">Actions</AdminTh>
                  </tr>
                </AdminThead>
                <tbody>
                  {filtered.map((producer) => (
                    <tr key={producer.id} className={ADMIN_ROW}>
                      <AdminTd>
                        <p className="font-bold text-gray-900">{producer.name}</p>
                        <p className="text-xs text-gray-400">/producteurs/{producer.slug}</p>
                      </AdminTd>
                      <AdminTd className="text-gray-500">{producer.locality}</AdminTd>
                      <AdminTd className="text-gray-500">{producer.specialty}</AdminTd>
                      <AdminTd className="text-gray-500">{producer.productIds?.length || 0}</AdminTd>
                      <AdminTd>
                        <AdminBadge tone={producer.status === 'published' ? 'success' : 'neutral'} dot>
                          {producer.status === 'published' ? 'Publié' : 'Brouillon'}
                        </AdminBadge>
                      </AdminTd>
                      <AdminTd align="right">{actions(producer)}</AdminTd>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            </div>
          </>
        )}

        <p className="text-xs text-gray-400">
          Rubrique publique :{' '}
          <Link to="/producteurs" className="font-semibold text-gray-600 underline">
            /producteurs
          </Link>
          . Seuls les producteurs « publiés » y apparaissent ; l’atelier « Carnets de terroir » reste une démonstration
          locale, séparée.
        </p>
      </div>

      {/* Formulaire producteur */}
      <AdminModal
        open={panelOpen}
        onClose={closePanel}
        title={isNew ? 'Nouveau producteur' : 'Modifier le producteur'}
        description="Localité seulement, jamais d’adresse précise."
        size="xl"
        footer={
          <>
            <AdminButton variant="secondary" onClick={closePanel}>
              Annuler
            </AdminButton>
            <AdminButton type="submit" form="admin-producer-form" disabled={busy}>
              {busy ? 'Enregistrement…' : 'Enregistrer'}
            </AdminButton>
          </>
        }
      >
        <form id="admin-producer-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Nom public" required>
            <input
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Localité" required hint="Commune, gouvernorat — jamais d’adresse précise">
            <input
              required
              value={form.locality}
              onChange={(event) => setForm({ ...form, locality: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Savoir-faire" required>
            <input
              required
              value={form.specialty}
              onChange={(event) => setForm({ ...form, specialty: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Saison (facultatif)">
            <input
              value={form.season || ''}
              onChange={(event) => setForm({ ...form, season: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Histoire du producteur" required hint="20 caractères minimum" className="sm:col-span-2">
            <textarea
              required
              minLength={20}
              rows={4}
              value={form.history}
              onChange={(event) => setForm({ ...form, history: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Photo" hint="URL ou /images/…">
            <input
              value={form.photoUrl || ''}
              onChange={(event) => setForm({ ...form, photoUrl: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Texte alternatif de la photo">
            <input
              value={form.photoAlt || ''}
              onChange={(event) => setForm({ ...form, photoAlt: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="E-mail de contact (facultatif)">
            <input
              type="email"
              value={form.contactEmail || ''}
              onChange={(event) => setForm({ ...form, contactEmail: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <div className="flex items-start gap-3 pt-6 text-sm text-gray-700">
            <input
              id="producer-contact-public"
              type="checkbox"
              checked={Boolean(form.contactPublic)}
              onChange={(event) => setForm({ ...form, contactPublic: event.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-gray-900"
            />
            <label htmlFor="producer-contact-public">Afficher cet e-mail sur le portrait public</label>
          </div>
          <AdminField label="Ordre d’affichage">
            <input
              type="number"
              min={0}
              value={form.displayOrder ?? 0}
              onChange={(event) => setForm({ ...form, displayOrder: Number(event.target.value) })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Statut">
            <select
              value={form.status || 'draft'}
              onChange={(event) => setForm({ ...form, status: event.target.value as ProducerPayload['status'] })}
              className={INPUT}
            >
              <option value="draft">Brouillon (non visible)</option>
              <option value="published">Publié</option>
            </select>
          </AdminField>
          <AdminField label="Identifiant d’URL (slug)" hint="Généré depuis le nom si laissé vide" className="sm:col-span-2">
            <input
              value={form.slug || ''}
              onChange={(event) => setForm({ ...form, slug: event.target.value })}
              className={INPUT}
            />
          </AdminField>

          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-[10px] font-bold uppercase tracking-widest text-gray-400">
              Produits réels associés ({form.productIds?.length || 0})
            </legend>
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-gray-200 p-3">
              {products.length === 0 ? (
                <p className="text-sm text-gray-400">Aucun produit dans le catalogue.</p>
              ) : (
                products.map((product) => (
                  <label
                    key={product._id}
                    className="flex items-center gap-3 rounded-lg px-1 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <input
                      type="checkbox"
                      checked={(form.productIds || []).includes(product._id || '')}
                      onChange={() => toggleProduct(product._id || '')}
                      className="h-4 w-4 rounded border-gray-300 accent-gray-900"
                    />
                    <span className="flex-1">{product.name}</span>
                    <span className="text-xs text-gray-400">{Number(product.price).toFixed(3)} TND</span>
                  </label>
                ))
              )}
            </div>
          </fieldset>
        </form>
      </AdminModal>

      {/* Confirmation de suppression */}
      <AdminModal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        size="md"
        title="Supprimer ce producteur ?"
        footer={
          <>
            <AdminButton variant="secondary" onClick={() => setToDelete(null)}>
              Annuler
            </AdminButton>
            <AdminButton variant="danger" onClick={remove} disabled={deleting}>
              {deleting ? 'Suppression…' : 'Supprimer définitivement'}
            </AdminButton>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          « <strong>{toDelete?.name}</strong> » sera supprimé et son portrait disparaîtra du site. Envisagez plutôt de le
          dépublier : les données et le rattachement des produits seraient perdus.
        </p>
      </AdminModal>
    </AdminShell>
  );
};

export default AdminProducers;
