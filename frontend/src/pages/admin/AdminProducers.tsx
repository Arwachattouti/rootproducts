import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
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
 */
const AdminProducers: React.FC = () => {
  const { data: producers = [], isLoading } = useGetAdminProducersQuery();
  const { data: products = [] } = useGetProductsQuery();
  const [createProducer, { isLoading: isCreating }] = useCreateProducerMutation();
  const [updateProducer, { isLoading: isUpdating }] = useUpdateProducerMutation();
  const [deleteProducer] = useDeleteProducerMutation();

  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState<ProducerPayload>(EMPTY);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 6000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return producers;
    return producers.filter((producer) =>
      [producer.name, producer.locality, producer.specialty, producer.slug]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [producers, search]);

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
    } catch (error: any) {
      setFeedback({ type: 'error', text: error?.data?.message || 'Enregistrement impossible.' });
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
    } catch (error: any) {
      setFeedback({ type: 'error', text: error?.data?.message || 'Changement de statut impossible.' });
    }
  };

  const remove = async (producer: Producer) => {
    if (!window.confirm(`Supprimer définitivement « ${producer.name} » ? Le portrait disparaîtra du site.`)) return;
    try {
      await deleteProducer(producer.id).unwrap();
      setFeedback({ type: 'ok', text: 'Producteur supprimé.' });
    } catch (error: any) {
      setFeedback({ type: 'error', text: error?.data?.message || 'Suppression impossible.' });
    }
  };

  const toggleProduct = (productId: string) => {
    const current = form.productIds || [];
    setForm({
      ...form,
      productIds: current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
    });
  };

  const busy = isCreating || isUpdating;
  const panelOpen = isNew || Boolean(editing);

  return (
    <AdminShell>
      <div className="p-6 lg:p-10 bg-[#F5F2EA] min-h-screen">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="font-seasons text-3xl text-[#4B2E05]">Producteurs partenaires</h1>
              <p className="text-sm text-[#4B2E05]/60 mt-1">
                Publier, dépublier et relier les produits réels du catalogue.
              </p>
            </div>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-xl transition-colors"
            >
              <Plus className="h-4 w-4" /> Nouveau producteur
            </button>
          </div>

          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`mb-6 flex items-start gap-3 rounded-xl border p-4 ${
                feedback.type === 'error' ? 'bg-red-50 border-red-200' : 'bg-[#357A32]/10 border-[#357A32]/30'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-[#357A32] mt-0.5" />
              )}
              <p className="font-seasons text-[#4B2E05]">{feedback.text}</p>
            </div>
          )}

          <div className="relative max-w-md mb-6">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#4B2E05]/40" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un producteur…"
              className="w-full font-seasons pl-11 pr-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
            />
          </div>

          {isLoading ? (
            <div className="flex items-center gap-3 text-[#4B2E05]/70 py-10" role="status">
              <Loader2 className="h-5 w-5 animate-spin" /> Chargement des producteurs…
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white border border-[#4B2E05]/10 rounded-2xl p-10 text-center">
              <p className="font-seasons text-[#4B2E05]">
                {producers.length === 0
                  ? 'Aucun producteur pour le moment. Créez le premier portrait.'
                  : 'Aucun producteur ne correspond à cette recherche.'}
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#4B2E05]/10 rounded-2xl overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-[#F5F2EA] text-[#4B2E05]/70 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Producteur</th>
                    <th className="px-4 py-3">Localité</th>
                    <th className="px-4 py-3">Savoir-faire</th>
                    <th className="px-4 py-3">Produits</th>
                    <th className="px-4 py-3">Statut</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#4B2E05]/10">
                  {filtered.map((producer) => (
                    <tr key={producer.id} className="align-top">
                      <td className="px-4 py-4">
                        <p className="font-seasons text-[#4B2E05]">{producer.name}</p>
                        <p className="text-xs text-[#4B2E05]/50">/producteurs/{producer.slug}</p>
                      </td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/70">{producer.locality}</td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/70">{producer.specialty}</td>
                      <td className="px-4 py-4 text-sm text-[#4B2E05]/70">{producer.productIds?.length || 0}</td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
                            producer.status === 'published'
                              ? 'bg-[#357A32]/10 text-[#357A32]'
                              : 'bg-[#4B2E05]/10 text-[#4B2E05]/70'
                          }`}
                        >
                          {producer.status === 'published' ? 'Publié' : 'Brouillon'}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => toggleStatus(producer)}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg border border-[#4B2E05]/20 hover:border-[#357A32] text-[#4B2E05] transition-colors"
                          >
                            {producer.status === 'published' ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" /> Dépublier
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" /> Publier
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(producer)}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg border border-[#4B2E05]/20 hover:border-[#357A32] text-[#4B2E05] transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(producer)}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {panelOpen && (
            <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4">
              <form
                onSubmit={submit}
                className="bg-white rounded-2xl w-full max-w-3xl my-8 p-6 sm:p-8 shadow-2xl"
              >
                <div className="flex items-start justify-between mb-6">
                  <h2 className="font-seasons text-2xl text-[#4B2E05]">
                    {isNew ? 'Nouveau producteur' : 'Modifier le producteur'}
                  </h2>
                  <button type="button" onClick={closePanel} aria-label="Fermer" className="text-[#4B2E05]/50 hover:text-[#4B2E05]">
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-sm text-[#4B2E05] mb-1 block">Nom public *</span>
                    <input
                      required
                      value={form.name}
                      onChange={(event) => setForm({ ...form, name: event.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm text-[#4B2E05] mb-1 block">Localité *</span>
                    <input
                      required
                      value={form.locality}
                      onChange={(event) => setForm({ ...form, locality: event.target.value })}
                      placeholder="Commune, gouvernorat — jamais d’adresse précise"
                      className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm text-[#4B2E05] mb-1 block">Savoir-faire *</span>
                    <input
                      required
                      value={form.specialty}
                      onChange={(event) => setForm({ ...form, specialty: event.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm text-[#4B2E05] mb-1 block">Saison (facultatif)</span>
                    <input
                      value={form.season || ''}
                      onChange={(event) => setForm({ ...form, season: event.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    />
                  </label>
                </div>

                <label className="block mt-4">
                  <span className="text-sm text-[#4B2E05] mb-1 block">Histoire du producteur * (20 caractères min.)</span>
                  <textarea
                    required
                    minLength={20}
                    rows={4}
                    value={form.history}
                    onChange={(event) => setForm({ ...form, history: event.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2 mt-4">
                  <label className="block">
                    <span className="text-sm text-[#4B2E05] mb-1 block">Photo (URL ou /images/…)</span>
                    <input
                      value={form.photoUrl || ''}
                      onChange={(event) => setForm({ ...form, photoUrl: event.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm text-[#4B2E05] mb-1 block">Texte alternatif de la photo</span>
                    <input
                      value={form.photoAlt || ''}
                      onChange={(event) => setForm({ ...form, photoAlt: event.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm text-[#4B2E05] mb-1 block">E-mail de contact (facultatif)</span>
                    <input
                      type="email"
                      value={form.contactEmail || ''}
                      onChange={(event) => setForm({ ...form, contactEmail: event.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    />
                  </label>
                  <label className="flex items-start gap-3 mt-7 text-sm text-[#4B2E05]/80">
                    <input
                      type="checkbox"
                      checked={Boolean(form.contactPublic)}
                      onChange={(event) => setForm({ ...form, contactPublic: event.target.checked })}
                      className="mt-0.5 h-4 w-4 accent-[#357A32]"
                    />
                    <span>Afficher cet e-mail sur le portrait public</span>
                  </label>
                  <label className="block">
                    <span className="text-sm text-[#4B2E05] mb-1 block">Ordre d’affichage</span>
                    <input
                      type="number"
                      min={0}
                      value={form.displayOrder ?? 0}
                      onChange={(event) => setForm({ ...form, displayOrder: Number(event.target.value) })}
                      className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    />
                  </label>
                  <label className="block">
                    <span className="text-sm text-[#4B2E05] mb-1 block">Statut</span>
                    <select
                      value={form.status || 'draft'}
                      onChange={(event) => setForm({ ...form, status: event.target.value as ProducerPayload['status'] })}
                      className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    >
                      <option value="draft">Brouillon (non visible)</option>
                      <option value="published">Publié</option>
                    </select>
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-sm text-[#4B2E05] mb-1 block">Identifiant d’URL (slug)</span>
                    <input
                      value={form.slug || ''}
                      onChange={(event) => setForm({ ...form, slug: event.target.value })}
                      placeholder="Généré depuis le nom si laissé vide"
                      className="w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 focus:outline-none focus:ring-2 focus:ring-[#357A32]/40"
                    />
                  </label>
                </div>

                <fieldset className="mt-6">
                  <legend className="text-sm text-[#4B2E05] mb-2">
                    Produits réels associés ({form.productIds?.length || 0})
                  </legend>
                  <div className="max-h-48 overflow-y-auto border border-[#4B2E05]/10 rounded-xl p-3 space-y-1">
                    {products.length === 0 ? (
                      <p className="text-sm text-[#4B2E05]/50">Aucun produit dans le catalogue.</p>
                    ) : (
                      products.map((product) => (
                        <label key={product._id} className="flex items-center gap-3 text-sm text-[#4B2E05]/80 py-1">
                          <input
                            type="checkbox"
                            checked={(form.productIds || []).includes(product._id || '')}
                            onChange={() => toggleProduct(product._id || '')}
                            className="h-4 w-4 accent-[#357A32]"
                          />
                          <span className="flex-1">{product.name}</span>
                          <span className="text-[#4B2E05]/40 text-xs">{Number(product.price).toFixed(3)} TND</span>
                        </label>
                      ))
                    )}
                  </div>
                </fieldset>

                <div className="flex flex-wrap justify-end gap-3 mt-8">
                  <button
                    type="button"
                    onClick={closePanel}
                    className="px-5 py-3 rounded-xl border border-[#4B2E05]/20 text-[#4B2E05] font-seasons hover:border-[#357A32] transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#357A32] hover:bg-[#4B2E05] disabled:opacity-60 text-white font-seasons transition-colors"
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    Enregistrer
                  </button>
                </div>
              </form>
            </div>
          )}

          <p className="text-xs text-[#4B2E05]/50 mt-8">
            Rubrique publique :{' '}
            <Link to="/producteurs" className="text-[#357A32] underline">
              /producteurs
            </Link>
            . Seuls les producteurs « publiés » y apparaissent ; l’atelier « Carnets de terroir » reste une
            démonstration locale, séparée.
          </p>
        </div>
      </div>
    </AdminShell>
  );
};

export default AdminProducers;
