import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGetUserOrdersQuery, useUpdateCartMutation } from '../../state/apiService';
import type { Order } from '../../types';
import { Package, ArrowRight, AlertCircle, Loader2, RotateCcw, Undo2 } from 'lucide-react';
import toast from 'react-hot-toast';
import ReturnRequestForm from '../../features/commandes/ReturnRequestForm';
import { linesToRestore, totalItemCount } from '../../utils/reorder';


const MesCommandes: React.FC = () => {
  const navigate = useNavigate();
  const { data: orders = [], isLoading, error } = useGetUserOrdersQuery();
  const [updateCart] = useUpdateCartMutation();
  // P1-11 : commande dont le formulaire de retour est ouvert, et réassort en cours.
  const [returnOrderId, setReturnOrderId] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  /**
   * « Commander à nouveau » : les lignes de la commande sont réinjectées une
   * par une dans le panier. Le serveur décide, ligne par ligne, de ce qui est
   * encore disponible — on ne prétend jamais que tout le panier a été
   * reconstitué.
   */
  const reorder = async (order: Order) => {
    const id = order._id || order.id || '';
    const lines = linesToRestore(order.items);
    if (lines.length === 0) {
      toast.error('Cette commande ne contient aucun produit encore identifiable.');
      return;
    }
    setReorderingId(id);
    try {
      for (const line of lines) {
        await updateCart(line).unwrap();
      }
      toast.success(
        `${totalItemCount(order.items)} article(s) ajouté(s) au panier. Vérifiez les quantités avant de commander.`,
      );
      navigate('/panier');
    } catch {
      toast.error(
        'Certains produits ne sont plus disponibles : vérifiez le contenu de votre panier.',
      );
      navigate('/panier');
    } finally {
      setReorderingId(null);
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const getStatusBadge = (status: string) => {
    const statuses: { [key: string]: { bg: string; text: string; label: string } } = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'En attente' },
      confirmed: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Confirmée' },
      shipped: { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Expédiée' },
      delivered: { bg: 'bg-green-100', text: 'text-green-800', label: 'Livrée' },
      cancelled: { bg: 'bg-red-100', text: 'text-red-800', label: 'Annulée' },
    };
    const s = statuses[status] || statuses.pending;
    return (
      <span className={`inline-block px-3 py-1 rounded-full text-xs sm:text-sm font-semibold ${s.bg} ${s.text}`}>
        {s.label}
      </span>
    );
  };

  const formatDate = (date: string | Date) => {
    return new Date(date).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="min-h-screen bg-white py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8 sm:mb-12">
          <div className="flex items-center gap-3 mb-4">
            <Package className="w-8 h-8 text-olive" />
            <h1 className="text-3xl sm:text-4xl font-serif text-cacao">Mes commandes</h1>
          </div>
          <p className="text-gray-600 text-sm sm:text-base">Suivi de l'historique de vos commandes</p>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="animate-spin w-10 h-10 text-olive mb-3" />
            <p className="text-gray-600">Chargement de vos commandes...</p>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 flex items-start gap-3 mb-8">
            <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-900 mb-1">Erreur</h3>
              <p className="text-red-700 text-sm">Impossible de charger vos commandes. Veuillez réessayer.</p>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !error && orders.length === 0 && (
          <div className="text-center py-16">
            <Package className="w-16 h-16 text-gray-500 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-700 mb-2">Aucune commande</h3>
            <p className="text-gray-600 mb-6">Vous n'avez pas encore passé de commande.</p>
            <button type="button"
              onClick={() => navigate('/products')}
              className="inline-block bg-olive text-white px-6 py-3 rounded-lg hover:bg-[#2a5c24] transition-colors"
            >
              Découvrir nos produits
            </button>
          </div>
        )}

        {/* Orders List */}
        {!isLoading && !error && orders.length > 0 && (
          <div className="space-y-4 sm:space-y-6">
            {orders.map((order: Order) => (
              <div
                key={order._id || order.id}
                className="border border-gray-200 rounded-lg hover:shadow-lg transition-shadow overflow-hidden"
              >
                <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  {/* Left Side - Order Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-3 sm:mb-2">
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Commande N°</p>
                        <p className="font-mono text-sm sm:text-base text-cacao font-semibold break-all">
                          #{(order._id || order.id || '').substring(0, 12)}...
                        </p>
                      </div>
                      <div>
                        {getStatusBadge(order.status)}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Date</p>
                        <p className="text-gray-700">{formatDate(order.createdAt)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Articles</p>
                        <p className="text-gray-700">{order.items.length}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Montant</p>
                        <p className="text-gray-700 font-semibold">{order.total} DT</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Paiement</p>
                        <p className={`${order.paymentStatus === 'collected' ? 'text-green-700' : 'text-yellow-700'}`}>
                          {order.paymentStatus === 'collected' ? '✓ Reçu' : 'En attente'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right Side - Actions */}
                  <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                    <button type="button"
                      onClick={() => navigate(`/commande/${order._id}`)}
                      className="flex items-center justify-center gap-2 bg-olive text-white px-6 py-3 rounded-lg hover:bg-[#2a5c24] transition-colors whitespace-nowrap font-seasons uppercase text-sm tracking-wide"
                    >
                      Détails
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button type="button"
                      onClick={() => reorder(order)}
                      disabled={reorderingId === (order._id || order.id)}
                      className="flex items-center justify-center gap-2 border border-cacao text-cacao px-5 py-3 rounded-lg hover:bg-paille transition-colors whitespace-nowrap font-seasons uppercase text-sm tracking-wide disabled:opacity-60"
                    >
                      {reorderingId === (order._id || order.id) ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      )}
                      Commander à nouveau
                    </button>
                    {/* Le retour n'est possible que sur une commande livrée : le
                        bouton n'apparaît donc que dans ce cas (le serveur
                        refuserait de toute façon). */}
                    {order.status === 'delivered' && (
                      <button type="button"
                        onClick={() =>
                          setReturnOrderId(
                            returnOrderId === (order._id || order.id) ? null : (order._id || order.id || null),
                          )
                        }
                        aria-expanded={returnOrderId === (order._id || order.id)}
                        aria-controls={`return-form-${order._id || order.id}`}
                        className="flex items-center justify-center gap-2 border border-gray-300 text-gray-700 px-5 py-3 rounded-lg hover:bg-gray-50 transition-colors whitespace-nowrap font-seasons uppercase text-sm tracking-wide"
                      >
                        <Undo2 className="w-4 h-4" aria-hidden="true" />
                        Demander un retour
                      </button>
                    )}
                  </div>
                </div>

                {returnOrderId === (order._id || order.id) && order.status === 'delivered' && (
                  <div id={`return-form-${order._id || order.id}`} className="px-4 sm:px-6 pb-4 sm:pb-6">
                    <ReturnRequestForm
                      orderId={order._id || order.id || ''}
                      onDone={(message) => {
                        toast.success(message);
                        setReturnOrderId(null);
                      }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MesCommandes;
