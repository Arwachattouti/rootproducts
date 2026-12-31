import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGetUserOrdersQuery } from '../../state/apiService';
import { Package, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';

import type { Order } from '../../types';
import { formatOrderReference } from '../../utils/orderReference';
import { formatOrderAmount, formatOrderDate } from '../../utils/orderDisplay';

const MesCommandes: React.FC = () => {
  const navigate = useNavigate();
  const { data: orders = [], isLoading, error, refetch } = useGetUserOrdersQuery();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const getStatusBadge = (status: unknown) => {
    const statuses: { [key: string]: { bg: string; text: string; label: string } } = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'En attente' },
      confirmed: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Confirmée' },
      shipped: { bg: 'bg-purple-100', text: 'text-purple-800', label: 'Expédiée' },
      delivered: { bg: 'bg-green-100', text: 'text-green-800', label: 'Livrée' },
      cancelled: { bg: 'bg-red-100', text: 'text-red-800', label: 'Annulée' },
    };
    const s = typeof status === 'string' && Object.prototype.hasOwnProperty.call(statuses, status)
      ? statuses[status]
      : { bg: 'bg-gray-100', text: 'text-gray-700', label: 'Statut indisponible' };
    return (
      <span className={`inline-block px-3 py-1 rounded-full text-xs sm:text-sm font-semibold ${s.bg} ${s.text}`}>
        {s.label}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-white py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8 sm:mb-12">
          <div className="flex items-center gap-3 mb-4">
            <Package className="w-8 h-8 text-[#357A32]" />
            <h1 className="text-3xl sm:text-4xl font-serif text-[#4B2E05]">Mes commandes</h1>
          </div>
          <p className="text-gray-600 text-sm sm:text-base">Jusqu’à 20 commandes récentes sont affichées. Pour une commande plus ancienne, contactez la boutique.</p>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="animate-spin w-10 h-10 text-[#357A32] mb-3" />
            <p className="text-gray-600">Chargement de vos commandes...</p>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-6 flex items-start gap-3 mb-8">
            <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-900 mb-1">Erreur</h3>
              <p className="text-red-700 text-sm">Impossible de charger vos commandes. Veuillez réessayer ou contacter la boutique.</p>
              <button type="button" onClick={() => { void refetch(); }} className="mt-2 text-sm font-semibold text-red-800 underline">Réessayer</button>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !error && orders.length === 0 && (
          <div className="text-center py-16">
            <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-700 mb-2">Aucune commande</h3>
            <p className="text-gray-600 mb-6">Vous n'avez pas encore passé de commande.</p>
            <button
              onClick={() => navigate('/products')}
              className="inline-block bg-[#357A32] text-white px-6 py-3 rounded-lg hover:bg-[#2a5c24] transition-colors"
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
                key={order._id}
                className="border border-gray-200 rounded-lg hover:shadow-lg transition-shadow overflow-hidden"
              >
                <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  {/* Left Side - Order Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-3 sm:mb-2">
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Référence</p>
                        <p className="text-sm sm:text-base text-[#4B2E05] font-semibold">
                          {formatOrderReference(order.orderNumber, order.isDemo === true)}
                        </p>
                      </div>
                      <div>
                        {getStatusBadge(order.status)}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Date</p>
                        <p className="text-gray-700">{formatOrderDate(order.createdAt)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Articles</p>
                        <p className="text-gray-700">{Array.isArray(order.items) ? order.items.length : 'Indisponible'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Montant</p>
                        <p className="text-gray-700 font-semibold">{formatOrderAmount(order.total)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Paiement</p>
                        <p className={order.paymentStatus === 'collected' ? 'text-green-700' : order.paymentStatus === 'pending' ? 'text-yellow-700' : 'text-gray-600'}>
                          {order.paymentStatus === 'collected' ? '✓ Reçu' : order.paymentStatus === 'pending' ? 'En attente' : 'Indisponible'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right Side - Action Button */}
                  <button
                    onClick={() => navigate(`/commande/${encodeURIComponent(order._id)}`)}
                    className="flex items-center justify-center gap-2 bg-[#357A32] text-white px-6 py-3 rounded-lg hover:bg-[#2a5c24] transition-colors whitespace-nowrap font-seasons uppercase text-sm tracking-wide"
                  >
                    Détails
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MesCommandes;
