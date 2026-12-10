import React, { useState } from 'react';
import {
  Plus, Search, Edit, Trash2, Save, X, Loader2,
  AlertCircle, CheckCircle2, BookOpen, Image as ImageIcon,
  Calendar, User, Tag, ArrowRight, Upload
} from 'lucide-react';
import {
  useGetBlogsQuery,
  useCreateBlogMutation,
  useUpdateBlogMutation,
  useDeleteBlogMutation
} from '../../state/apiService';
import AdminLayout from '../../components/AdminLayout';
import { AdminError, AdminLoading } from '../../components/admin/AdminState';
import { BlogPost } from '../../types';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

const AdminBlog: React.FC = () => {
  const { data: blogs = [], isLoading, isError, refetch } = useGetBlogsQuery();
  const [createBlog, { isLoading: isCreating }] = useCreateBlogMutation();
  const [updateBlog, { isLoading: isUpdating }] = useUpdateBlogMutation();
  const [deleteBlog] = useDeleteBlogMutation();

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [editingBlog, setEditingBlog] = useState<BlogPost | null>(null);
  const [formData, setFormData] = useState<Partial<BlogPost>>({
    title: '',
    category: 'Nutrition',
    author: 'Admin RootProducts',
    content: '',
    excerpt: '',
    image: '',
    tags: []
  });

  const categories = ['Nutrition', 'Culture', 'Jardinage', 'Cuisine', 'Technique'];

  const filteredBlogs = blogs.filter(blog => {
    const title = blog.title || '';
    const excerpt = blog.excerpt || '';
    const matchesSearch = title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         excerpt.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || blog.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const openModal = (blog?: BlogPost) => {
    if (blog) {
      setEditingBlog(blog);
      setFormData({ ...blog });
    } else {
      setEditingBlog(null);
      setFormData({
        title: '',
        category: 'Nutrition',
        author: 'Admin RootProducts',
        content: '',
        excerpt: '',
        image: '',
        tags: [],
        date: new Date().toISOString(),
        readTime: '5 min'
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingBlog) {
        await updateBlog({ id: editingBlog._id, ...formData }).unwrap();
        toast.success('Article mis à jour !');
      } else {
        await createBlog(formData).unwrap();
        toast.success('Article publié avec succès !');
      }
      setShowModal(false);
    } catch (err) {
      toast.error('Une erreur est survenue');
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Supprimer cet article définitivement ?')) {
      try {
        await deleteBlog(id).unwrap();
        toast.success('Article supprimé');
      } catch (err) {
        toast.error('Erreur lors de la suppression');
      }
    }
  };

  const openCloudinaryWidget = () => {
    if ((window as any).cloudinary) {
      const widget = (window as any).cloudinary.createUploadWidget(
        {
          cloudName: 'dxk2lvcjy',
          uploadPreset: 'Root_products',
          sources: ['local', 'url', 'camera'],
          multiple: false,
          folder: 'blog',
        },
        (error: any, result: any) => {
          if (!error && result && result.event === 'success') {
            setFormData(prev => ({ ...prev, image: result.info.secure_url }));
          }
        }
      );
      widget.open();
    }
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <AdminLoading label="Chargement des articles…" />
      </AdminLayout>
    );
  }

  if (isError) {
    return (
      <AdminLayout>
        <AdminError
          error={{ message: 'Impossible de charger les articles du blog.', hint: 'Réessayez dans un instant.', retryable: true }}
          onRetry={() => refetch()}
        />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">Gestion du Blog</h1>
          <p className="text-gray-500 font-bold uppercase text-xs tracking-widest mt-1">Édition & SEO Editorial</p>
        </div>
        <button
          onClick={() => openModal()}
          className="bg-gray-900 text-white px-8 py-4 rounded-2xl font-black text-sm tracking-widest hover:bg-black transition-all flex items-center justify-center gap-2 shadow-xl active:scale-95"
        >
          <Plus size={18} /> NOUVEL ARTICLE
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-green-600 transition-colors" size={20} />
          <input
            type="text"
            placeholder="Rechercher un article..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-4 bg-white border border-gray-100 rounded-2xl shadow-sm outline-none focus:ring-4 focus:ring-green-500/10 transition-all font-bold"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="bg-white border border-gray-100 rounded-2xl px-6 py-4 shadow-sm outline-none font-black text-xs uppercase tracking-widest cursor-pointer hover:bg-gray-50 transition-all"
        >
          <option value="all">Toutes les catégories</option>
          {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
        </select>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
        {filteredBlogs.map(blog => (
          <motion.div
            layout
            key={blog._id}
            className="group bg-white rounded-[2rem] border border-gray-100 overflow-hidden shadow-sm hover:shadow-2xl transition-all duration-500"
          >
            <div className="relative h-56 overflow-hidden">
              <img
                src={blog.image || 'https://via.placeholder.com/800x400'}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                alt={blog.title}
              />
              <div className="absolute top-4 left-4">
                <span className="px-4 py-1.5 bg-white/90 backdrop-blur rounded-full text-[10px] font-black uppercase tracking-widest text-gray-900 shadow-sm">
                  {blog.category}
                </span>
              </div>
            </div>
            <div className="p-8">
              <div className="flex items-center gap-4 text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">
                <span className="flex items-center gap-1.5">
                  <Calendar size={12} /> {blog.date ? new Date(blog.date).toLocaleDateString() : 'Date inconnue'}
                </span>
                <span className="flex items-center gap-1.5"><User size={12} /> {blog.author || 'Anonyme'}</span>
              </div>
              <h3 className="text-xl font-black text-gray-900 leading-tight mb-3 group-hover:text-green-600 transition-colors line-clamp-2">
                {blog.title}
              </h3>
              <p className="text-gray-500 text-sm font-medium line-clamp-3 mb-6 leading-relaxed">
                {blog.excerpt}
              </p>
              <div className="flex items-center justify-between pt-6 border-t border-gray-50">
                <div className="flex gap-2">
                  <button onClick={() => openModal(blog)} className="p-3 bg-gray-50 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all">
                    <Edit size={18} />
                  </button>
                  <button onClick={() => handleDelete(blog._id)} className="p-3 bg-gray-50 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all">
                    <Trash2 size={18} />
                  </button>
                </div>
                <button className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-green-600 hover:gap-3 transition-all">
                  VOIR L'ARTICLE <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Empty State */}
      {filteredBlogs.length === 0 && (
        <div className="text-center py-20 bg-white rounded-[3rem] border border-dashed border-gray-200">
          <BookOpen className="mx-auto h-12 w-12 text-gray-200 mb-4" />
          <p className="text-gray-400 font-black uppercase tracking-[0.2em]">Aucun article trouvé</p>
        </div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm"
              onClick={() => setShowModal(false)}
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-4xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <div>
                  <h2 className="text-2xl font-black text-gray-900 tracking-tight">
                    {editingBlog ? 'Modifier l\'article' : 'Nouvel Article'}
                  </h2>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Éditeur de contenu pro</p>
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 hover:bg-white rounded-full transition-colors text-gray-400">
                  <X />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 overflow-y-auto space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Titre de l'article</label>
                    <input
                      required
                      value={formData.title || ''}
                      onChange={e => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl font-bold outline-none focus:bg-white focus:ring-4 focus:ring-green-500/10 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Catégorie</label>
                    <select
                      value={formData.category || 'Nutrition'}
                      onChange={e => setFormData({ ...formData, category: e.target.value as any })}
                      className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl font-black text-xs uppercase tracking-widest outline-none appearance-none cursor-pointer focus:bg-white focus:ring-4 focus:ring-green-500/10 transition-all"
                    >
                      {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Image de couverture</label>
                  <div 
                    onClick={openCloudinaryWidget}
                    className="relative h-48 rounded-2xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center cursor-pointer hover:border-green-400 group transition-all overflow-hidden"
                  >
                    {formData.image ? (
                      <>
                        <img src={formData.image} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <span className="text-white font-black text-[10px] uppercase tracking-widest">Changer l'image</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <Upload className="text-gray-300 mb-2 group-hover:text-green-500 transition-colors" />
                        <span className="text-gray-400 font-bold text-xs">Uploader via Cloudinary</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Résumé (Excerpt)</label>
                  <textarea
                    required
                    rows={2}
                    value={formData.excerpt || ''}
                    onChange={e => setFormData({ ...formData, excerpt: e.target.value })}
                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl font-medium text-sm outline-none focus:bg-white focus:ring-4 focus:ring-green-500/10 transition-all resize-none"
                    placeholder="Un court résumé pour les cartes d'aperçu..."
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Contenu de l'article</label>
                  <textarea
                    required
                    rows={10}
                    value={formData.content || ''}
                    onChange={e => setFormData({ ...formData, content: e.target.value })}
                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl font-medium text-sm outline-none focus:bg-white focus:ring-4 focus:ring-green-500/10 transition-all min-h-[300px]"
                    placeholder="Écrivez votre article ici..."
                  />
                </div>

                <div className="pt-4">
                  <button
                    disabled={isCreating || isUpdating}
                    type="submit"
                    className="w-full bg-gray-900 text-white py-5 rounded-2xl font-black text-sm tracking-[0.2em] hover:bg-black transition-all shadow-xl flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    {(isCreating || isUpdating) ? <Loader2 className="animate-spin" /> : <Save size={20} />}
                    {editingBlog ? 'METTRE À JOUR L\'ARTICLE' : 'PUBLIER L\'ARTICLE'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
    </AdminLayout>
  );
};

export default AdminBlog;
