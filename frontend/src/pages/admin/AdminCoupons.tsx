import React, { useState } from 'react';
import { useGetCouponsQuery, useCreateCouponMutation, useDeleteCouponMutation } from '../../state/apiService';
import toast from 'react-hot-toast';
import { Ticket, Plus, Trash2, Loader2, Calendar, ShoppingBag, X } from 'lucide-react';
import { Coupon } from '../../types';
import { motion, AnimatePresence } from 'framer-motion';
import AdminLayout from '../../components/AdminLayout';
import { AdminError, AdminLoading } from '../../components/admin/AdminState';

const AdminCoupons: React.FC = () => {
  const { data: coupons, isLoading, isError, refetch } = useGetCouponsQuery();
  const [createCoupon, { isLoading: isCreating }] = useCreateCouponMutation();
  const [deleteCoupon] = useDeleteCouponMutation();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Coupon>>({
    code: '',
    discountType: 'percentage',
    discountValue: 0,
    minOrderValue: 0,
    maxUses: undefined,
    expiresAt: '',
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code || !formData.discountValue) {
      toast.error('Veuillez remplir les champs obligatoires');
      return;
    }

    try {
      await createCoupon(formData).unwrap();
      toast.success('Code promo créé avec succès');
      setIsModalOpen(false);
      setFormData({
        code: '',
        discountType: 'percentage',
        discountValue: 0,
        minOrderValue: 0,
        maxUses: undefined,
        expiresAt: '',
      });
    } catch (error: any) {
      toast.error(error.data?.message || 'Erreur lors de la création');
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Voulez-vous vraiment supprimer ce code promo ?')) {
      try {
        await deleteCoupon(id).unwrap();
        toast.success('Code supprimé');
      } catch (error: any) {
        toast.error('Erreur lors de la suppression');
      }
    }
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <AdminLoading label="Chargement des codes promo…" />
      </AdminLayout>
    );
  }

  if (isError) {
    return (
      <AdminLayout>
        <AdminError
          error={{ message: 'Impossible de charger les codes promo.', hint: 'Réessayez dans un instant.', retryable: true }}
          onRetry={() => refetch()}
        />
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
    <div className="space-y-6 pb-12">
      {/* Header section optimized for mobile */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 sm:p-8 rounded-[2rem] shadow-sm border border-gray-100">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 flex items-center gap-3 italic">
            <Ticket className="text-green-600 w-8 h-8" /> Promo Codes
          </h1>
          <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mt-1">Gérez vos offres et réductions</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-gray-900 text-white px-8 py-4 rounded-2xl hover:bg-black transition-all flex items-center justify-center gap-2 font-black text-sm tracking-widest shadow-xl active:scale-95"
        >
          <Plus className="w-5 h-5" />
          NOUVEAU CODE
        </button>
      </div>

      {/* Desktop View Table */}
      <div className="hidden lg:block bg-white rounded-[2.5rem] shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50/50 border-b border-gray-100">
              <tr>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Code</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Réduction</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Conditions</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Statut Utilisation</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest">Date Fin</th>
                <th className="px-8 py-6 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {coupons?.map((coupon) => (
                <tr key={coupon._id} className="hover:bg-green-50/20 transition-all group">
                  <td className="px-8 py-6">
                    <span className="inline-block px-4 py-1.5 bg-gray-900 text-white font-black rounded-xl tracking-widest text-sm shadow-md group-hover:scale-105 transition-transform">
                      {coupon.code}
                    </span>
                  </td>
                  <td className="px-8 py-6">
                    <span className="text-base font-black text-gray-900">
                      {coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : `${coupon.discountValue} DT`}
                    </span>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">OFFRE {coupon.discountType === 'percentage' ? 'RELATIVE' : 'FIXE'}</p>
                  </td>
                  <td className="px-8 py-6">
                    <p className="text-sm font-bold text-gray-700">
                      {coupon.minOrderValue > 0 ? `Min. ${coupon.minOrderValue} DT` : 'Sans minimum'}
                    </p>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex flex-col gap-1">
                        <div className="w-32 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div 
                                className="h-full bg-green-500" 
                                style={{ width: `${coupon.maxUses ? (coupon.usedCount / coupon.maxUses * 100) : (coupon.usedCount > 0 ? 100 : 0)}%` }}
                            />
                        </div>
                        <span className="text-[10px] font-black text-gray-400 uppercase">
                          {coupon.usedCount} {coupon.maxUses ? `/ ${coupon.maxUses}` : 'utilisations'}
                        </span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-2 text-sm font-bold text-gray-600">
                      <Calendar size={14} className="text-gray-400" />
                      {coupon.expiresAt ? new Date(coupon.expiresAt).toLocaleDateString('fr-TN') : 'Illimité'}
                    </div>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <button
                      onClick={() => handleDelete(coupon._id!)}
                      className="p-3 text-red-400 hover:bg-red-50 hover:text-red-600 rounded-xl transition-all"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </td>
                </tr>
              ))}
              {(!coupons || coupons.length === 0) && (
                <tr>
                  <td colSpan={6} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                        <Ticket className="w-12 h-12 text-gray-100" />
                        <p className="text-gray-400 font-black uppercase tracking-widest text-xs">Aucun code promo actif actuellement</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card View */}
      <div className="lg:hidden space-y-4">
        {coupons?.map((coupon) => (
            <div key={coupon._id} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden">
                <div className="flex justify-between items-start mb-4">
                    <span className="inline-block px-3 py-1 bg-gray-900 text-white font-black rounded-lg tracking-widest text-xs">
                        {coupon.code}
                    </span>
                    <button
                      onClick={() => handleDelete(coupon._id!)}
                      className="p-2 text-red-400 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                </div>
                
                {/* Duo de valeurs chiffrées : deux colonnes restent lisibles dès 320 px. */}
                <div className="grid grid-cols-2 gap-4 mb-4" data-layout="value-pair">
                    <div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Réduction</p>
                        <p className="text-lg font-black text-gray-900">
                             {coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : `${coupon.discountValue} DT`}
                        </p>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Minimum</p>
                        <p className="text-sm font-bold text-gray-700">{coupon.minOrderValue} DT</p>
                    </div>
                </div>

                <div className="pt-4 border-t border-gray-50 flex justify-between items-center">
                    <div className="flex items-center gap-2 text-[10px] font-black text-gray-400 uppercase">
                        <Calendar size={12} /> {coupon.expiresAt ? new Date(coupon.expiresAt).toLocaleDateString('fr-TN') : 'Illimité'}
                    </div>
                    <div className="text-[10px] font-black text-green-600 uppercase bg-green-50 px-2 py-1 rounded-md">
                        {coupon.usedCount} UTILISATIONS
                    </div>
                </div>
            </div>
        ))}
      </div>

      {/* Modal Création - Premium Style */}
      <AnimatePresence>
        {isModalOpen && (
            <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm"
                    onClick={() => setIsModalOpen(false)}
                />
                <motion.div 
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                    className="relative w-full max-w-lg bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col"
                >
                    <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                        <div>
                            <h2 className="text-2xl font-black text-gray-900 tracking-tight">Générer un Coupon</h2>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Incentive marketing expert</p>
                        </div>
                        <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-white rounded-full transition-colors text-gray-400">
                            <X />
                        </button>
                    </div>

                    <form onSubmit={handleCreate} className="p-8 space-y-6">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Code Promo</label>
                            <input
                                type="text"
                                required
                                placeholder="EX: ROOTPRONTO20"
                                value={formData.code}
                                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl font-black text-gray-900 focus:bg-white focus:ring-4 focus:ring-green-500/10 transition-all outline-none"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Type</label>
                                <select
                                    value={formData.discountType}
                                    onChange={(e) => setFormData({ ...formData, discountType: e.target.value as 'percentage'|'fixed' })}
                                    className="w-full px-4 py-4 bg-gray-50 border-none rounded-2xl font-bold text-xs uppercase tracking-widest outline-none appearance-none cursor-pointer focus:bg-white transition-all"
                                >
                                    <option value="percentage">Pourcentage %</option>
                                    <option value="fixed">Montant fixe DT</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Valeur</label>
                                <input
                                    type="number"
                                    required
                                    min="1"
                                    value={formData.discountValue}
                                    onChange={(e) => setFormData({ ...formData, discountValue: Number(e.target.value) })}
                                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl font-black text-gray-900 outline-none focus:bg-white transition-all"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Min. Commande (DT)</label>
                                <input
                                    type="number"
                                    min="0"
                                    value={formData.minOrderValue}
                                    onChange={(e) => setFormData({ ...formData, minOrderValue: Number(e.target.value) })}
                                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl font-bold text-gray-900 outline-none focus:bg-white transition-all"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-2">Fin de validité</label>
                                <input
                                    type="date"
                                    value={formData.expiresAt ? String(formData.expiresAt).split('T')[0] : ''}
                                    onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
                                    className="w-full px-6 py-4 bg-gray-50 border-none rounded-2xl font-bold text-gray-900 outline-none focus:bg-white transition-all"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isCreating}
                            className="w-full bg-gray-900 text-white py-5 rounded-2xl font-black text-sm tracking-[0.2em] hover:bg-black transition-all shadow-xl flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50 mt-4"
                        >
                            {isCreating ? <Loader2 className="animate-spin" /> : <Ticket size={20} />}
                            CRÉER LE COUPON
                        </button>
                    </form>
                </motion.div>
            </div>
        )}
      </AnimatePresence>
    </div>
    </AdminLayout>
  );
};

export default AdminCoupons;

