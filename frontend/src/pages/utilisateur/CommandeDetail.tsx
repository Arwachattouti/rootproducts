import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useGetOrderByIdQuery } from '../../state/apiService';
import { formatTunisianPhone } from '../../utils/phone';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../../utils/productImage';
import {
  ArrowLeft,
  Package,
  MapPin,
  Truck,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

/** Ligne du journal de statut renvoyée par `/api/orders/:id/history` (P2-5). */
interface StatusHistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy?: string;
  note?: string | null;
  createdAt: string;
}

const CommandeDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: order, isLoading, error } = useGetOrderByIdQuery(id || '');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  /**
   * P2-5 : dates réelles de chaque étape, quand le serveur les a enregistrées.
   * Les hooks restent avant les retours anticipés (règles des hooks React).
   */
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const orderId = order?._id || order?.id || '';

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    (async () => {
      try {
        const { writeHeaders } = await import('../../utils/csrf');
        const response = await fetch(`/api/orders/${orderId}/history`, {
          credentials: 'include',
          headers: await writeHeaders(),
        });
        if (!response.ok || cancelled) return;
        const payload = await response.json();
        if (!cancelled) setHistory(Array.isArray(payload?.data) ? payload.data : []);
      } catch {
        // Historique indisponible : la frise s'affiche sans dates.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  /** Date enregistrée pour un statut, si elle existe. */
  const reachedAt = (status: string) => {
    const entry = [...history].reverse().find((item) => item.toStatus === status);
    if (!entry?.createdAt) return null;
    const parsed = new Date(entry.createdAt);
    return Number.isNaN(parsed.getTime())
      ? null
      : parsed.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  };

  // Sous-total tel que le serveur l'a facturé : le total inclut la livraison,
  // donc on ne peut plus le déduire comme avant.
  const itemsSubtotal = (order?.items ?? []).reduce(
    (sum, item) => sum + Number(item.price ?? 0) * Number(item.quantity ?? 0),
    0,
  );

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-white px-4">
        <Loader2 className="animate-spin w-10 h-10 text-olive mb-3" />
        <p className="text-gray-600">Chargement de votre commande...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-4">
        <div className="max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">Commande non trouvée</h2>
          <p className="text-gray-600 mb-6">Impossible de charger les détails de votre commande.</p>
          <button type="button"
            onClick={() => navigate('/mes-commandes')}
            className="bg-olive text-white px-6 py-3 rounded-lg hover:bg-[#2a5c24] transition-colors inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour à mes commandes
          </button>
        </div>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    const colors: { [key: string]: string } = {
      pending: 'bg-yellow-100 text-yellow-800',
      confirmed: 'bg-blue-100 text-blue-800',
      shipped: 'bg-purple-100 text-purple-800',
      delivered: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800',
    };
    return colors[status] || colors.pending;
  };

  const getStatusLabel = (status: string) => {
    const labels: { [key: string]: string } = {
      pending: 'En attente',
      confirmed: 'Confirmée',
      shipped: 'Expédiée',
      delivered: 'Livrée',
      cancelled: 'Annulée',
    };
    return labels[status] || status;
  };

  const formatDate = (date: string | Date) => {
    return new Date(date).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const statusOrder = ['pending', 'confirmed', 'shipped', 'delivered'];
  const currentStatusIndex = statusOrder.indexOf(order.status);

  return (
    <div className="min-h-screen bg-white py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Header with Back Button */}
        <button type="button"
          onClick={() => navigate('/mes-commandes')}
          className="flex items-center gap-2 text-olive hover:text-[#2a5c24] mb-8 font-semibold transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          Retour à mes commandes
        </button>

        {/* Order Header */}
        <div className="mb-8 pb-8 border-b border-gray-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <p className="text-sm text-gray-500 uppercase tracking-wide font-semibold mb-1">Numéro de commande</p>
              <p className="font-mono text-2xl text-cacao font-bold">#{(order._id || order.id || '').substring(0, 12)}...</p>
            </div>
            <div className={`inline-block px-4 py-2 rounded-full font-semibold text-lg ${getStatusColor(order.status)}`}>
              {getStatusLabel(order.status)}
            </div>
          </div>
          <p className="text-gray-600">Passée le {formatDate(order.createdAt)}</p>
        </div>

        {/* Status Timeline */}
        <div className="mb-12 p-6 bg-gray-50 rounded-lg">
          <h3 className="font-semibold text-cacao mb-6">Statut de votre commande</h3>
          <div className="flex items-center justify-between relative">
            {statusOrder.map((status, index) => (
              <div key={status} className="flex flex-col items-center flex-1 relative">
                {/* Progress line */}
                {index < statusOrder.length - 1 && (
                  <div
                    className={`absolute top-5 left-[50%] w-[calc(100%-1rem)] h-1 ${
                      currentStatusIndex >= index ? 'bg-olive' : 'bg-gray-300'
                    }`}
                  />
                )}
                {/* Circle */}
                <div
                  className={`relative w-10 h-10 rounded-full flex items-center justify-center mb-3 font-semibold text-white z-10 ${
                    currentStatusIndex >= index ? 'bg-olive' : 'bg-gray-300'
                  }`}
                >
                  {currentStatusIndex >= index ? (
                    <CheckCircle2 className="w-6 h-6" />
                  ) : (
                    index + 1
                  )}
                </div>
                {/* Label */}
                <p className="text-xs sm:text-sm font-semibold text-center text-gray-700">
                  {getStatusLabel(status)}
                </p>
                {currentStatusIndex >= index && (
                  <p className="mt-1 text-[11px] text-center text-gray-500">
                    {reachedAt(status) ?? 'date non enregistrée'}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Items */}
            <div className="border border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-cacao mb-6 flex items-center gap-2">
                <Package className="w-5 h-5" />
                Articles commandés ({order.items.length})
              </h3>
              <div className="space-y-4">
                {order.items.map((item, index) => (
                  <div key={index} className="flex gap-4 pb-4 border-b border-gray-100 last:border-0 last:pb-0">
                    {item.image && (
                      <img
                        src={item.image || PRODUCT_IMAGE_PLACEHOLDER}
                        width={160}
                        height={160}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        className="w-20 h-20 object-cover rounded-lg flex-shrink-0"
                      />
                    )}
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900 mb-1">{item.name}</h4>
                      <p className="text-sm text-gray-600 mb-2">Quantité: {item.quantity}</p>
                      <p className="font-semibold text-olive">{item.price} DT</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Shipping Address */}
            <div className="border border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-cacao mb-4 flex items-center gap-2">
                <MapPin className="w-5 h-5" />
                Adresse de livraison
              </h3>
              <div className="text-gray-700 space-y-1">
                {order.customerName && (
                  <p className="font-semibold">Destinataire : {order.customerName}</p>
                )}
                {order.customerPhone && (
                  <p>
                    Téléphone :{' '}
                    <a href={`tel:${order.customerPhone}`} className="text-olive underline underline-offset-2">
                      {formatTunisianPhone(order.customerPhone)}
                    </a>
                  </p>
                )}
                <p className="font-semibold">{order.shippingAddress?.street || 'Rue non renseignée'}</p>
                <p>
                  {order.shippingAddress?.postalCode} {order.shippingAddress?.city}
                </p>
                {order.shippingAddress?.governorate && (
                  <p>Gouvernorat : {order.shippingAddress.governorate}</p>
                )}
                <p>{order.shippingAddress?.country || 'Tunisie'}</p>
              </div>
            </div>

            {/* Tracking Info */}
            {order.trackingNumber && (
              <div className="border border-gray-200 rounded-lg p-6 bg-blue-50">
                <h3 className="text-lg font-semibold text-cacao mb-4 flex items-center gap-2">
                  <Truck className="w-5 h-5" />
                  Numéro de suivi
                </h3>
                <p className="font-mono text-lg font-semibold text-blue-900">{order.trackingNumber}</p>
              </div>
            )}
          </div>

          {/* Sidebar - Order Summary */}
          <div className="space-y-6">
            {/* Payment Details */}
            <div className="border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-cacao mb-4">Détails du paiement</h3>
              <div className="space-y-3 text-sm">
                {/* Le total enregistré inclut désormais la livraison : on
                    affiche le détail au lieu de le déduire. */}
                <div className="flex justify-between">
                  <span className="text-gray-600">Sous-total articles</span>
                  <span className="font-semibold">{itemsSubtotal.toFixed(3)} DT</span>
                </div>
                {order.discountApplied ? (
                  <div className="flex justify-between text-green-700">
                    <span>Réduction</span>
                    <span className="font-semibold">-{order.discountApplied.toFixed(3)} DT</span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-gray-600">
                    Livraison{order.shippingMethod === 'express' ? ' express' : ''}
                  </span>
                  <span className="font-semibold">
                    {(order.shippingCost ?? 0) > 0
                      ? `${(order.shippingCost ?? 0).toFixed(3)} DT`
                      : 'Offerte'}
                  </span>
                </div>
                <div className="border-t pt-3 flex justify-between text-base font-bold">
                  <span>Total</span>
                  <span className="text-olive">{order.total.toFixed(3)} DT</span>
                </div>
              </div>
            </div>

            {/* Payment Status */}
            <div className="border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-cacao mb-4">Mode de paiement</h3>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-gray-600 mb-1">Méthode</p>
                  <p className="font-semibold">À la livraison (COD)</p>
                </div>
                <div>
                  <p className="text-gray-600 mb-1">Statut</p>
                  <p
                    className={`font-semibold ${
                      order.paymentStatus === 'collected' ? 'text-green-700' : 'text-yellow-700'
                    }`}
                  >
                    {order.paymentStatus === 'collected' ? '✓ Payée' : 'En attente'}
                  </p>
                </div>
              </div>
            </div>

            {/* Need Help */}
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
              <p className="text-sm text-gray-700 mb-4">Vous avez une question sur votre commande ?</p>
              <button type="button" className="w-full bg-olive text-white py-2 rounded-lg hover:bg-[#2a5c24] transition-colors text-sm font-semibold">
                Contacter le support
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CommandeDetail;
