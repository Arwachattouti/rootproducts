import React, { useMemo, useState } from 'react';
import { BookOpen, Edit, Image as ImageIcon, Plus, Save, Search, Trash2, Upload } from 'lucide-react';
import {
  useCreateBlogMutation,
  useDeleteBlogMutation,
  useGetBlogsQuery,
  useUpdateBlogMutation,
} from '../../state/apiService';
import { AdminShell } from '../../components/AdminLayout';
import { AdminEmpty, AdminError, AdminLoading } from '../../components/admin/AdminState';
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
  AdminToolbar,
  ADMIN_ICON_BUTTON,
  INPUT,
  SURFACE,
} from '../../components/admin/ui';
import type { BlogPost } from '../../types';
import toast from 'react-hot-toast';

const CATEGORIES = ['Nutrition', 'Culture', 'Jardinage', 'Cuisine', 'Technique'];

const EMPTY_FORM: Partial<BlogPost> = {
  title: '',
  category: 'Nutrition',
  author: 'ROOT history',
  content: '',
  excerpt: '',
  image: '',
  tags: [],
};

const date = (value?: string) => {
  if (!value) return 'Date inconnue';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 'Date inconnue'
    : parsed.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
};

/**
 * Gestion éditoriale du blog.
 *
 * Mise en page harmonisée avec les autres écrans : en-tête, cartes de
 * statistiques réelles, recherche + filtre, grille de cartes (pas de tableau,
 * l'aperçu visuel fait partie du contenu) et une modale unique d'édition.
 */
const AdminBlog: React.FC = () => {
  const { data: blogs = [], isLoading, isError, refetch } = useGetBlogsQuery();
  const [createBlog, { isLoading: isCreating }] = useCreateBlogMutation();
  const [updateBlog, { isLoading: isUpdating }] = useUpdateBlogMutation();
  const [deleteBlog] = useDeleteBlogMutation();

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [editingBlog, setEditingBlog] = useState<BlogPost | null>(null);
  const [formData, setFormData] = useState<Partial<BlogPost>>(EMPTY_FORM);
  const [toDelete, setToDelete] = useState<BlogPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredBlogs = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return blogs.filter((blog) => {
      const matchesCategory = categoryFilter === 'all' || blog.category === categoryFilter;
      const matchesSearch =
        !term ||
        (blog.title || '').toLowerCase().includes(term) ||
        (blog.excerpt || '').toLowerCase().includes(term);
      return matchesCategory && matchesSearch;
    });
  }, [blogs, searchTerm, categoryFilter]);

  const openModal = (blog?: BlogPost) => {
    if (blog) {
      setEditingBlog(blog);
      setFormData({ ...blog });
    } else {
      setEditingBlog(null);
      setFormData({
        ...EMPTY_FORM,
        date: new Date().toISOString(),
        readTime: '5 min',
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      if (editingBlog) {
        await updateBlog({ id: editingBlog._id, ...formData }).unwrap();
        toast.success('Article mis à jour.');
      } else {
        await createBlog(formData).unwrap();
        toast.success('Article publié.');
      }
      setShowModal(false);
    } catch {
      toast.error('Article non enregistré : vérifiez les champs obligatoires.');
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteBlog(toDelete._id).unwrap();
      toast.success('Article supprimé.');
      setToDelete(null);
    } catch {
      toast.error('Suppression impossible.');
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const openCloudinaryWidget = () => {
    const cloudinary = window.cloudinary;
    if (cloudinary) {
      const widget = cloudinary.createUploadWidget(
        {
          cloudName: 'dxk2lvcjy',
          uploadPreset: 'Root_products',
          sources: ['local', 'url', 'camera'],
          multiple: false,
          folder: 'blog',
        },
        (error, result) => {
          const imageUrl = result?.info?.secure_url;
          if (!error && result?.event === 'success' && imageUrl) {
            setFormData((prev) => ({ ...prev, image: imageUrl }));
          }
        },
      );
      widget.open();
    } else {
      toast.error('Téléversement indisponible : collez plutôt une URL d’image.');
    }
  };

  if (isLoading) {
    return (
      <AdminShell>
        <AdminLoading label="Chargement des articles…" />
      </AdminShell>
    );
  }

  if (isError) {
    return (
      <AdminShell>
        <AdminError
          error={{ message: 'Impossible de charger les articles du blog.', hint: 'Réessayez dans un instant.', retryable: true }}
          onRetry={() => refetch()}
        />
      </AdminShell>
    );
  }

  const withImage = blogs.filter((blog) => Boolean(blog.image)).length;
  const categories = new Set(blogs.map((blog) => blog.category).filter(Boolean)).size;

  return (
    <AdminShell>
      <div className="space-y-6">
        <AdminPageHeader
          title="Blog & Recettes"
          description="Édition des articles publiés sur la rubrique publique /blog."
          actions={
            <AdminButton onClick={() => openModal()} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              Nouvel article
            </AdminButton>
          }
        />

        <AdminStatGrid>
          <AdminStatCard
            label="Articles"
            value={blogs.length}
            hint="Tous statuts confondus"
            icon={<BookOpen className="h-4 w-4" aria-hidden="true" />}
          />
          <AdminStatCard label="Avec couverture" value={withImage} hint="Image de couverture renseignée" />
          <AdminStatCard label="Catégories utilisées" value={categories} hint={`Sur ${CATEGORIES.length} disponibles`} />
          <AdminStatCard
            label="Résultats affichés"
            value={filteredBlogs.length}
            hint="Après recherche et filtre"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
          />
        </AdminStatGrid>

        <AdminToolbar>
          <AdminSearch
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Rechercher un article…"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            label="Rechercher un article"
          />
          <AdminSelect
            label="Filtrer par catégorie"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="all">Toutes les catégories</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </AdminSelect>
        </AdminToolbar>

        {filteredBlogs.length === 0 ? (
          <AdminCard flush>
            <AdminEmpty
              title={blogs.length === 0 ? 'Aucun article publié' : 'Aucun article ne correspond'}
              description={
                blogs.length === 0
                  ? 'Rédigez le premier article : il apparaîtra sur /blog dès sa publication.'
                  : 'Effacez la recherche ou changez de catégorie.'
              }
              action={
                <AdminButton onClick={() => openModal()} icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
                  Nouvel article
                </AdminButton>
              }
            />
          </AdminCard>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredBlogs.map((blog) => (
              <article key={blog._id} className={`${SURFACE} group flex flex-col overflow-hidden`}>
                <div className="relative h-40 overflow-hidden bg-ink-50">
                  {blog.image ? (
                    <img
                      src={blog.image}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <ImageIcon className="h-8 w-8 text-ink-200" aria-hidden="true" />
                    </div>
                  )}
                  <span className="absolute left-3 top-3">
                    <AdminBadge tone="dark">{blog.category}</AdminBadge>
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h3 className="line-clamp-2 text-sm font-semibold text-ink-950">{blog.title}</h3>
                  <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-ink-500">{blog.excerpt}</p>
                  <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-ink-400">
                    {date(blog.date)} · {blog.author || 'Auteur inconnu'}
                  </p>
                  <div className="mt-3 flex justify-end gap-2 border-t border-ink-100 pt-3">
                    <button
                      type="button"
                      onClick={() => openModal(blog)}
                      className={ADMIN_ICON_BUTTON}
                      aria-label="Modifier l’article"
                      title="Modifier"
                    >
                      <Edit className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDelete(blog)}
                      className={`${ADMIN_ICON_BUTTON} hover:bg-rose-600`}
                      aria-label="Supprimer l’article"
                      title="Supprimer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Éditeur */}
      <AdminModal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editingBlog ? 'Modifier l’article' : 'Nouvel article'}
        description="Le résumé s’affiche sur les cartes de la rubrique /blog."
        size="xl"
        footer={
          <>
            <AdminButton variant="secondary" onClick={() => setShowModal(false)}>
              Annuler
            </AdminButton>
            <AdminButton
              type="submit"
              form="admin-blog-form"
              disabled={isCreating || isUpdating}
              icon={<Save className="h-4 w-4" aria-hidden="true" />}
            >
              {isCreating || isUpdating ? 'Enregistrement…' : editingBlog ? 'Mettre à jour' : 'Publier'}
            </AdminButton>
          </>
        }
      >
        <form id="admin-blog-form" onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Titre" required className="sm:col-span-2">
            <input
              required
              value={formData.title || ''}
              onChange={(event) => setFormData({ ...formData, title: event.target.value })}
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Catégorie">
            <select
              value={formData.category || 'Nutrition'}
              onChange={(event) => setFormData({ ...formData, category: event.target.value as BlogPost['category'] })}
              className={INPUT}
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </AdminField>
          <AdminField label="Auteur">
            <input
              value={formData.author || ''}
              onChange={(event) => setFormData({ ...formData, author: event.target.value })}
              className={INPUT}
            />
          </AdminField>

          {/*
            P1-22 : le slug décide de l'URL publique (`/blog/<slug>`). Il est
            enregistré par le serveur à la création s'il est laissé vide, et
            n'est JAMAIS modifié automatiquement ensuite — changer le slug d'un
            article déjà partagé casserait les liens.
          */}
          <AdminField
            label="Identifiant d’URL (slug)"
            hint="Laisser vide à la création : le serveur le génère depuis le titre. Une fois publié, le changer change l’adresse de l’article."
            className="sm:col-span-2"
          >
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-xs font-semibold text-ink-400">/blog/</span>
              <input
                value={formData.slug || ''}
                onChange={(event) => setFormData({ ...formData, slug: event.target.value })}
                placeholder="recolte-des-olives"
                className={INPUT}
              />
            </div>
          </AdminField>

          <AdminField
            label="Image de couverture"
            hint="Téléverser via Cloudinary, ou coller une URL"
            className="sm:col-span-2"
          >
            <div className="space-y-2">
              <div
                onClick={openCloudinaryWidget}
                className="flex h-32 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[10px] border-2 border-dashed border-ink-200 bg-ink-50 transition-colors hover:border-gray-400"
              >
                {formData.image ? (
                  <img src={formData.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <>
                    <Upload className="mb-1 h-5 w-5 text-ink-300" aria-hidden="true" />
                    <span className="text-xs font-medium text-ink-400">Téléverser une image</span>
                  </>
                )}
              </div>
              <input
                value={formData.image || ''}
                onChange={(event) => setFormData({ ...formData, image: event.target.value })}
                placeholder="https://res.cloudinary.com/…/article.jpg"
                className={INPUT}
              />
            </div>
          </AdminField>

          <AdminField label="Résumé" required className="sm:col-span-2">
            <textarea
              required
              rows={2}
              value={formData.excerpt || ''}
              onChange={(event) => setFormData({ ...formData, excerpt: event.target.value })}
              placeholder="Un court résumé pour les cartes d’aperçu…"
              className={INPUT}
            />
          </AdminField>
          <AdminField label="Contenu de l’article" required className="sm:col-span-2">
            <textarea
              required
              rows={10}
              value={formData.content || ''}
              onChange={(event) => setFormData({ ...formData, content: event.target.value })}
              placeholder="Écrivez votre article ici…"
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
        title="Supprimer cet article ?"
        footer={
          <>
            <AdminButton variant="secondary" onClick={() => setToDelete(null)}>
              Annuler
            </AdminButton>
            <AdminButton variant="danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Suppression…' : 'Supprimer définitivement'}
            </AdminButton>
          </>
        }
      >
        <p className="text-sm text-ink-700">
          « <strong>{toDelete?.title}</strong> » sera retiré du blog. Cette action est définitive.
        </p>
      </AdminModal>
    </AdminShell>
  );
};

export default AdminBlog;
