import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { AdminShell } from '../../components/AdminLayout';
import {
  useGetAdminProducersQuery,
  useGetProductsQuery,
  useSetProducerForProductMutation,
} from '../../state/apiService';
import { writeHeaders } from '../../utils/csrf';
import type { Product } from '../../types';

/**
 * Gestion du catalogue réel.
 *
 * La publication et la visibilité des produits démo sont décidées par l'API
 * (seuls les produits non démo sortent de `GET /api/products`). Cet écran
 * crée, modifie et supprime donc les vraies fiches : nom, prix, stock,
 * catégorie, images, description, poids, ingrédients et bienfaits.
 *
 * Les champs envoyés correspondent exactement au schéma de validation du
 * backend (`validateProduct`) : une fiche incomplète est refusée des deux
 * côtés, avec le message d'erreur renvoyé par l'API.
 */

type ProductForm = {
  name: string;
  price: string;
  description: string;
  category: string;
  countInStock: string;
  images: string;
  weight: string;
  ingredients: string;
  benefits: string;
  origin: string;
  sku: string;
};

const EMPTY: ProductForm = {
  name: '',
  price: '',
  description: '',
  category: '',
  countInStock: '0',
  images: '',
  weight: '',
  ingredients: '',
  benefits: '',
  origin: '',
  sku: '',
};

const splitList = (value: string) =>
  value
    .split(/[,\n;]/)
    .map((item) => item.trim())
    .filter(Boolean);

const toForm = (product: Product): ProductForm => ({
  name: product.name || '',
  price: product.price !== undefined && product.price !== null ? String(product.price) : '',
  description: product.description || '',
  category: product.category || '',
  countInStock: product.countInStock !== undefined ? String(product.countInStock) : '0',
  images: (product.images || []).join('\n'),
  weight: product.weight || '',
  ingredients: (product.ingredients || []).join(', '),
  benefits: (product.benefits || []).join(', '),
  origin: product.origin || '',
  sku: product.sku || '',
});

const AdminProducts: React.FC = () => {
  const { data: products = [], isLoading, refetch } = useGetProductsQuery();
  const { data: producers = [] } = useGetAdminProducersQuery();
  const [setProducerForProduct] = useSetProducerForProductMutation();
  // Producteur choisi dans le formulaire ('' = aucun rattachement).
  const [producerId, setProducerId] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState<ProductForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 6000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const categories = useMemo(
    () => Array.from(new Set(products.map((product) => product.category).filter(Boolean))).sort(),
    [products],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return products;
    return products.filter((product) =>
      [product.name, product.category, product.sku, product.origin]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [products, search]);

  const openNew = () => {
    setForm(EMPTY);
    setProducerId('');
    setEditing(null);
    setIsNew(true);
  };

  const knownProducer = (productId?: string | null) => {
    if (!productId) return '';
    const holder = producers.find((producer) => (producer.productIds || []).includes(productId));
    return holder?.id ? String(holder.id) : '';
  };

  const openEdit = (product: Product) => {
    setForm(toForm(product));
    setProducerId(knownProducer(product._id));
    setEditing(product._id || null);
    setIsNew(false);
  };

  const closePanel = () => {
    setEditing(null);
    setIsNew(false);
    setForm(EMPTY);
    setProducerId('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const payload: Record<string, any> = {
      name: form.name.trim(),
      price: Number(form.price),
      description: form.description.trim(),
      category: form.category.trim(),
      countInStock: Number(form.countInStock),
      images: splitList(form.images),
      weight: form.weight.trim() || undefined,
      ingredients: splitList(form.ingredients),
      benefits: splitList(form.benefits),
      origin: form.origin.trim() || undefined,
      sku: form.sku.trim() || undefined,
    };
    try {
      const response = await fetch(isNew ? '/api/products' : `/api/products/${editing}`, {
        method: isNew ? 'POST' : 'PUT',
        credentials: 'include',
        headers: await writeHeaders(),
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const details = Array.isArray(body?.errors)
          ? body.errors.map((item: any) => item?.message || item).join(' · ')
          : '';
        throw new Error(details || body?.message || 'Enregistrement impossible.');
      }
      const savedId = body?.data?._id || body?.data?.id || body?._id || body?.id;
      const productId = isNew ? savedId : editing;

      // Rattachement au producteur : c'est ce lien qui fait apparaître le
      // produit sur la fiche publique du producteur (/producteurs/:slug).
      let producerNote = '';
      if (productId) {
        try {
          await setProducerForProduct({ productId: String(productId), producerId: producerId || null }).unwrap();
          producerNote = producerId ? ' Rattaché au producteur sélectionné.' : '';
        } catch {
          producerNote = ' Enregistré, mais le rattachement au producteur a échoué : rouvrez la fiche pour réessayer.';
        }
      }

      setFeedback({ type: 'ok', text: `${isNew ? 'Produit créé.' : 'Produit enregistré.'}${producerNote}` });
      closePanel();
      refetch();
    } catch (error: any) {
      setFeedback({ type: 'error', text: error?.message || 'Enregistrement impossible.' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (product: Product) => {
    if (!window.confirm(`Supprimer « ${product.name} » du catalogue ? Cette action est définitive.`)) return;
    try {
      const response = await fetch(`/api/products/${product._id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: await writeHeaders(),
      });
      if (!response.ok) throw new Error('Suppression impossible.');
      setFeedback({ type: 'ok', text: 'Produit supprimé.' });
      refetch();
    } catch (error: any) {
      setFeedback({ type: 'error', text: error?.message || 'Suppression impossible.' });
    }
  };

  const inputClass =
    'w-full px-4 py-3 rounded-xl border border-[#4B2E05]/20 bg-white text-[#4B2E05] focus:outline-none focus:ring-2 focus:ring-[#357A32]/40';

  return (
    <AdminShell>
      <div className="p-6 lg:p-10 bg-[#F5F2EA] min-h-screen">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="font-seasons text-3xl text-[#4B2E05]">Catalogue</h1>
              <p className="text-sm text-[#4B2E05]/60 mt-1">
                Créer, modifier et retirer les fiches produits réelles. Les produits démo restent masqués.
              </p>
            </div>
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 bg-[#357A32] hover:bg-[#4B2E05] text-white font-seasons px-5 py-3 rounded-xl transition-colors"
            >
              <Plus className="h-4 w-4" /> Nouveau produit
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

          <div className="max-w-md mb-6">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un produit…"
              className={inputClass}
            />
          </div>

          <div className="bg-white border border-[#4B2E05]/10 rounded-2xl overflow-hidden">
            {isLoading ? (
              <div className="flex items-center gap-3 p-8 text-[#4B2E05]/70" role="status">
                <Loader2 className="h-5 w-5 animate-spin" /> Chargement du catalogue…
              </div>
            ) : filtered.length === 0 ? (
              <p className="p-10 text-center font-seasons text-[#4B2E05]">
                {products.length === 0 ? 'Aucun produit dans le catalogue.' : 'Aucun produit ne correspond.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-[#F5F2EA] text-[#4B2E05]/70 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Produit</th>
                      <th className="px-4 py-3">Catégorie</th>
                      <th className="px-4 py-3">Prix</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#4B2E05]/10">
                    {filtered.map((product) => (
                      <tr key={product._id}>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            {product.images?.[0] && (
                              <img
                                src={product.images[0]}
                                alt=""
                                className="h-10 w-10 rounded-lg object-cover border border-[#4B2E05]/10"
                              />
                            )}
                            <div>
                              <p className="font-seasons text-[#4B2E05]">{product.name}</p>
                              <p className="text-xs text-[#4B2E05]/45">{product.sku || '—'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-sm text-[#4B2E05]/70">{product.category}</td>
                        <td className="px-4 py-4 text-sm font-semibold text-[#357A32]">
                          {Number(product.price).toFixed(3)} TND
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex text-xs font-semibold px-2.5 py-1 rounded-full ${
                              Number(product.countInStock) < 10
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-[#357A32]/10 text-[#357A32]'
                            }`}
                          >
                            {product.countInStock} unité(s)
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(product)}
                              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg border border-[#4B2E05]/20 hover:border-[#357A32] text-[#4B2E05] transition-colors"
                            >
                              <Pencil className="h-3.5 w-3.5" /> Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => remove(product)}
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
          </div>

          <p className="text-xs text-[#4B2E05]/50 mt-6">
            Les produits démo (masqués côté public) n'apparaissent pas ici : cet écran pilote le catalogue réellement
            vendu.
          </p>
        </div>
      </div>

      {(isNew || editing) && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4">
          <form onSubmit={submit} className="bg-white rounded-2xl w-full max-w-3xl my-8 p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between mb-6">
              <h2 className="font-seasons text-2xl text-[#4B2E05]">
                {isNew ? 'Nouveau produit' : 'Modifier le produit'}
              </h2>
              <button type="button" onClick={closePanel} aria-label="Fermer" className="text-[#4B2E05]/50 hover:text-[#4B2E05]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-sm text-[#4B2E05] mb-1 block">Nom * (3 caractères min.)</span>
                <input required minLength={3} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Prix (TND) *</span>
                <input
                  required
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Stock (unités)</span>
                <input
                  type="number"
                  min="0"
                  value={form.countInStock}
                  onChange={(event) => setForm({ ...form, countInStock: event.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Catégorie *</span>
                <input
                  required
                  list="admin-product-categories"
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                  className={inputClass}
                />
                <datalist id="admin-product-categories">
                  {categories.map((category) => (
                    <option key={category} value={category} />
                  ))}
                </datalist>
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Producteur</span>
                <select value={producerId} onChange={(event) => setProducerId(event.target.value)} className={inputClass}>
                  <option value="">Aucun rattachement</option>
                  {producers.map((producer) => (
                    <option key={producer.id} value={producer.id}>
                      {producer.name}
                      {producer.status === 'published' ? '' : ' (brouillon)'}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-[#4B2E05]/50 mt-1 block">
                  Le produit apparaîtra sur la fiche publique du producteur si celui-ci est publié.
                </span>
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Référence (SKU)</span>
                <input value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} className={inputClass} />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm text-[#4B2E05] mb-1 block">Description * (10 caractères min.)</span>
                <textarea
                  required
                  minLength={10}
                  rows={4}
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm text-[#4B2E05] mb-1 block">Images * (une URL par ligne)</span>
                <textarea
                  required
                  rows={2}
                  value={form.images}
                  onChange={(event) => setForm({ ...form, images: event.target.value })}
                  placeholder="https://res.cloudinary.com/…/photo.jpg"
                  className={inputClass}
                />
                <span className="text-xs text-[#4B2E05]/50">Au moins une image est obligatoire pour publier une fiche.</span>
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Poids / format</span>
                <input
                  value={form.weight}
                  onChange={(event) => setForm({ ...form, weight: event.target.value })}
                  placeholder="500 g"
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Origine</span>
                <input value={form.origin} onChange={(event) => setForm({ ...form, origin: event.target.value })} className={inputClass} />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Ingrédients (séparés par des virgules)</span>
                <input
                  value={form.ingredients}
                  onChange={(event) => setForm({ ...form, ingredients: event.target.value })}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="text-sm text-[#4B2E05] mb-1 block">Bienfaits (séparés par des virgules)</span>
                <input
                  value={form.benefits}
                  onChange={(event) => setForm({ ...form, benefits: event.target.value })}
                  className={inputClass}
                />
              </label>
            </div>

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
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#357A32] hover:bg-[#4B2E05] disabled:opacity-60 text-white font-seasons transition-colors"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
};

export default AdminProducts;
