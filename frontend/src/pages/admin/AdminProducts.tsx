import { getApiErrorMessage } from '../../utils/apiError';
import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
  type BadgeTone,
} from '../../components/admin/ui';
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
 * crée, modifie et supprime les vraies fiches : nom, prix, stock, catégorie,
 * images, description, poids, ingrédients et bienfaits.
 *
 * Les champs envoyés correspondent exactement au schéma de validation du
 * backend (`validateProduct`) : une fiche incomplète est refusée des deux
 * côtés, avec le message d'erreur renvoyé par l'API. La suppression passe par
 * une modale de confirmation au lieu de `window.confirm`.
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

const money = (value: unknown) => `${Number(value || 0).toFixed(3)} TND`;

const stockTone = (stock: number, threshold = 10): BadgeTone =>
  stock <= 0 ? 'danger' : stock < threshold ? 'warning' : 'success';

const AdminProducts: React.FC = () => {
  const { data: products = [], isLoading, refetch } = useGetProductsQuery();
  const { data: producers = [] } = useGetAdminProducersQuery();
  const [setProducerForProduct] = useSetProducerForProductMutation();
  // Producteur choisi dans le formulaire ('' = aucun rattachement).
  const [producerId, setProducerId] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editing, setEditing] = useState<string | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState<ProductForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  // Confirmation de suppression dans une modale identique aux autres écrans.
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 6000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const categories = useMemo(
    () => Array.from(new Set(products.map((product) => product.category).filter(Boolean))).sort() as string[],
    [products],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = categoryFilter === 'all' || product.category === categoryFilter;
      if (!matchesCategory) return false;
      if (!term) return true;
      return [product.name, product.category, product.sku, product.origin]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [products, search, categoryFilter]);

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
    const payload: Record<string, unknown> = {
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
          ? body.errors.map((item: unknown) => {
              if (typeof item === 'string') return item;
              return item && typeof item === 'object' && 'message' in item && typeof item.message === 'string' ? item.message : '';
            }).filter(Boolean).join(' · ')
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
    } catch (error) {
      setFeedback({ type: 'error', text: getApiErrorMessage(error, 'Enregistrement impossible.') });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/products/${toDelete._id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: await writeHeaders(),
      });
      if (!response.ok) throw new Error('Suppression impossible.');
      setFeedback({ type: 'ok', text: 'Produit supprimé.' });
      setToDelete(null);
      refetch();
    } catch (error) {
      setFeedback({ type: 'error', text: getApiErrorMessage(error, 'Suppression impossible.') });
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const lowStock = products.filter((product) => Number(product.countInStock) < 10).length;
  const outOfStock = products.filter((product) => Number(product.countInStock) <= 0).length;
  const catalogueValue = products.reduce(
    (sum, product) => sum + Number(product.price || 0) * Number(product.countInStock || 0),
    0,
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader
          title="Catalogue"
          description="Créer, modifier et retirer les fiches produits réelles. Les produits démo restent masqués."
          actions={
            <AdminButton onClick={openNew} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              Nouveau produit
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
          <AdminStatCard label="Produits réels" value={products.length} hint="Hors produits démo" />
          <AdminStatCard
            label="Stock faible"
            value={lowStock}
            hint="Moins de 10 unités"
            tone={lowStock > 0 ? 'warning' : 'neutral'}
          />
          <AdminStatCard
            label="En rupture"
            value={outOfStock}
            hint={outOfStock > 0 ? 'À réapprovisionner' : 'Aucune rupture'}
            tone={outOfStock > 0 ? 'danger' : 'neutral'}
          />
          <AdminStatCard label="Valeur du stock" value={money(catalogueValue)} hint="Prix × quantités" />
        </AdminStatGrid>

        <AdminToolbar>
          <AdminSearch
            value={search}
            onChange={setSearch}
            placeholder="Rechercher un produit…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher un produit"
          />
          <AdminSelect
            label="Filtrer par catégorie"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="all">Toutes les catégories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </AdminSelect>
        </AdminToolbar>

        {isLoading ? (
          <AdminCard flush>
            <p className="p-10 text-center text-sm text-gray-500" role="status">
              Chargement du catalogue…
            </p>
          </AdminCard>
        ) : filtered.length === 0 ? (
          <AdminCard flush>
            <AdminEmpty
              title={products.length === 0 ? 'Aucun produit dans le catalogue' : 'Aucun produit ne correspond'}
              description={
                products.length === 0
                  ? 'Créez la première fiche produit pour la rendre visible en boutique.'
                  : 'Effacez la recherche ou changez de catégorie.'
              }
              action={
                <AdminButton onClick={openNew} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                  Nouveau produit
                </AdminButton>
              }
            />
          </AdminCard>
        ) : (
          <>
            <div className="space-y-3 lg:hidden">
              {filtered.map((product) => (
                <div key={product._id} className={`${SURFACE} p-4`}>
                  <div className="flex items-start gap-3">
                    {product.images?.[0] && (
                      <img src={product.images[0]} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-black text-gray-900">{product.name}</p>
                      <p className="text-xs text-gray-400">
                        {product.category || 'Sans catégorie'} · {product.sku || 'sans référence'}
                      </p>
                    </div>
                    <AdminBadge tone={stockTone(Number(product.countInStock))}>{product.countInStock}</AdminBadge>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-sm font-bold text-gray-900">{money(product.price)}</span>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => openEdit(product)} className={ADMIN_ICON_BUTTON} aria-label="Modifier">
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setToDelete(product)}
                        className={`${ADMIN_ICON_BUTTON} hover:bg-rose-600`}
                        aria-label="Supprimer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden lg:block">
              <AdminTable aria-label="Catalogue produits">
                <AdminThead>
                  <tr>
                    <AdminTh>Produit</AdminTh>
                    <AdminTh>Catégorie</AdminTh>
                    <AdminTh>Prix</AdminTh>
                    <AdminTh>Stock</AdminTh>
                    <AdminTh align="right">Actions</AdminTh>
                  </tr>
                </AdminThead>
                <tbody>
                  {filtered.map((product) => (
                    <tr key={product._id} className={ADMIN_ROW}>
                      <AdminTd>
                        <div className="flex items-center gap-3">
                          {product.images?.[0] && (
                            <img src={product.images[0]} alt="" className="h-10 w-10 rounded-xl object-cover" />
                          )}
                          <div>
                            <p className="font-bold text-gray-900">{product.name}</p>
                            <p className="text-xs text-gray-400">{product.sku || '—'}</p>
                          </div>
                        </div>
                      </AdminTd>
                      <AdminTd className="text-gray-500">{product.category || '—'}</AdminTd>
                      <AdminTd className="font-semibold text-gray-900">{money(product.price)}</AdminTd>
                      <AdminTd>
                        <AdminBadge tone={stockTone(Number(product.countInStock))}>
                          {product.countInStock} unité(s)
                        </AdminBadge>
                      </AdminTd>
                      <AdminTd align="right">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => openEdit(product)} className={ADMIN_ICON_BUTTON} aria-label="Modifier">
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setToDelete(product)}
                            className={`${ADMIN_ICON_BUTTON} hover:bg-rose-600`}
                            aria-label="Supprimer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </AdminTd>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            </div>
          </>
        )}

        <p className="text-xs text-gray-400">
          Les produits démo (masqués côté public) n’apparaissent pas ici : cet écran pilote le catalogue réellement vendu.
        </p>
      </div>

      {/* Formulaire produit dans la modale commune */}
      <AdminModal
        open={isNew || Boolean(editing)}
        onClose={closePanel}
        title={isNew ? 'Nouveau produit' : 'Modifier le produit'}
        description="Les champs marqués * sont exigés par l’API avant publication."
        size="xl"
        footer={
          <>
            <AdminButton variant="secondary" onClick={closePanel}>
              Annuler
            </AdminButton>
            <AdminButton type="submit" form="admin-product-form" disabled={saving}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </AdminButton>
          </>
        }
      >
        <form id="admin-product-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Nom" required hint="3 caractères minimum" className="sm:col-span-2">
            <input
              required
              minLength={3}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Prix (TND)" required>
            <input
              required
              type="number"
              min="0.001"
              step="0.001"
              value={form.price}
              onChange={(event) => setForm({ ...form, price: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Stock (unités)">
            <input
              type="number"
              min="0"
              value={form.countInStock}
              onChange={(event) => setForm({ ...form, countInStock: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Catégorie" required>
            <input
              required
              list="admin-product-categories"
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
              className={INPUT}
            />
            <datalist id="admin-product-categories">
              {categories.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </AdminField>
          <AdminField
            label="Producteur"
            hint="Le produit apparaîtra sur la fiche publique du producteur si celui-ci est publié."
          >
            <select value={producerId} onChange={(event) => setProducerId(event.target.value)} className={INPUT}>
              <option value="">Aucun rattachement</option>
              {producers.map((producer) => (
                <option key={producer.id} value={producer.id}>
                  {producer.name}
                  {producer.status === 'published' ? '' : ' (brouillon)'}
                </option>
              ))}
            </select>
          </AdminField>
          <AdminField label="Référence (SKU)">
            <input value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} className={INPUT} />
          </AdminField>
          <AdminField label="Description" required hint="10 caractères minimum" className="sm:col-span-2">
            <textarea
              required
              minLength={10}
              rows={4}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Images" required hint="Une URL par ligne — au moins une image pour publier." className="sm:col-span-2">
            <textarea
              required
              rows={2}
              value={form.images}
              onChange={(event) => setForm({ ...form, images: event.target.value })}
              placeholder="https://res.cloudinary.com/…/photo.jpg"
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Poids / format">
            <input
              value={form.weight}
              onChange={(event) => setForm({ ...form, weight: event.target.value })}
              placeholder="500 g"
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Origine">
            <input value={form.origin} onChange={(event) => setForm({ ...form, origin: event.target.value })} className={INPUT} />
          </AdminField>
          <AdminField label="Ingrédients" hint="Séparés par des virgules">
            <input
              value={form.ingredients}
              onChange={(event) => setForm({ ...form, ingredients: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Bienfaits" hint="Séparés par des virgules">
            <input
              value={form.benefits}
              onChange={(event) => setForm({ ...form, benefits: event.target.value })}
              className={INPUT}
            />
          </AdminField>
        </form>
      </AdminModal>

      {/* Confirmation de suppression */}
      <AdminModal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        size="md"
        title="Supprimer ce produit ?"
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
          « <strong>{toDelete?.name}</strong> » sera retiré du catalogue et du site public. Cette action est définitive.
        </p>
      </AdminModal>
    </AdminShell>
  );
};

export default AdminProducts;
