import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import {
  Truck,
  MapPin,
  User,
  ArrowLeft,
  Loader2,
  ChevronRight,
  CheckCircle,
  PackageCheck,
  DollarSign,
} from 'lucide-react';

import {
  useGetCartQuery,
  useCreateOrderMutation,
  useClearCartMutation,
  useValidateCouponMutation,
  useGetShippingSettingsQuery,
} from '../../state/apiService';
import {
  getLineUnitPrice,
  computeShippingCost,
  FALLBACK_STANDARD_SHIPPING_COST,
  FALLBACK_FREE_SHIPPING_THRESHOLD,
} from '../../utils/pricing';
import toast from 'react-hot-toast';
import { messageFromApiError } from '../../utils/apiError';

const Checkout: React.FC = () => {
  const navigate = useNavigate();
  const { data: cart, isLoading: isCartLoading } = useGetCartQuery();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const items = useMemo(() => {
    return (cart?.items ?? []).filter((item) => Boolean(item.product));
  }, [cart]);

  // C-03 : prix de la variante choisie quand applicable
  const subTotal = useMemo(() => {
    return items.reduce((acc: number, item) => {
      return acc + getLineUnitPrice(item) * (item.quantity || 0);
    }, 0);
  }, [items]);

  const [promoCode, setPromoCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [validateCoupon, { isLoading: isValidatingCoupon }] = useValidateCouponMutation();

  // C-02 : frais de livraison réels (réglages admin via /api/settings/shipping)
  const { data: shippingSettings } = useGetShippingSettingsQuery();
  const standardShippingCost = shippingSettings?.standardShippingCost ?? FALLBACK_STANDARD_SHIPPING_COST;
  const freeShippingThreshold = shippingSettings?.freeShippingThreshold ?? FALLBACK_FREE_SHIPPING_THRESHOLD;

  const discountedSubtotal = useMemo(() => {
    let t = subTotal;
    if (appliedCoupon) {
      t -= appliedCoupon.discount;
      if (t < 0) t = 0;
    }
    return t;
  }, [subTotal, appliedCoupon]);

  const shippingCost = useMemo(
    () => computeShippingCost(discountedSubtotal, standardShippingCost, freeShippingThreshold),
    [discountedSubtotal, standardShippingCost, freeShippingThreshold],
  );

  const total = useMemo(() => discountedSubtotal + shippingCost, [discountedSubtotal, shippingCost]);

  const [currentStep, setCurrentStep] = useState(1);
  const [createOrder, { isLoading: isCreatingOrder }] = useCreateOrderMutation();
  const [clearCart] = useClearCartMutation();

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    postalCode: '',
    country: 'Tunisie',
  });

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleApplyCoupon = async () => {
    if (!promoCode.trim()) return;
    try {
      const result = await validateCoupon({ code: promoCode, orderValue: subTotal }).unwrap();
      setAppliedCoupon({ code: result.couponCode, discount: result.discountAmount });
      toast.success(result.message);
    } catch (error) {
      toast.error(messageFromApiError(error) || 'Code promo invalide');
      setAppliedCoupon(null);
    }
  };

  const steps = [
    { id: 1, name: 'Identité', icon: User },
    { id: 2, name: 'Livraison', icon: Truck },
    { id: 3, name: 'Paiement', icon: DollarSign },
    { id: 4, name: 'Confirmation', icon: CheckCircle },
  ];

  const canGoNext = () => {
    if (currentStep === 1)
      return !!(
        formData.firstName &&
        formData.lastName &&
        formData.email &&
        formData.phone
      );
    return true;
  };

  // ✅ Création de la commande avec idempotencyKey + COD
  const handleSubmitOrder = async () => {
    if (!formData.address || !formData.city || !formData.postalCode) {
      toast.error('❌ Adresse de livraison incomplète');
      return;
    }

    const idempotencyKey = uuidv4(); // ✅ Clé unique pour chaque tentative

    try {
      const orderPayload = {
        items: items.map((item) => ({
          product: item.product._id,
          name: item.product.name,
          quantity: item.quantity,
          price: item.product.price,
          image: item.product.images?.[0] || '',
          variationId: item.variationId || undefined,
        })),
        shippingAddress: {
          address: formData.address,
          city: formData.city,
          postalCode: formData.postalCode,
          country: formData.country,
        },
        couponCode: appliedCoupon?.code,
        discountApplied: appliedCoupon?.discount || 0,
        idempotencyKey, // ✅ NOUVEAU - Prévient les doublons
      };

      // 1. Créer la commande
      const result = await createOrder(orderPayload).unwrap();

      // 2. Vider le panier
      await clearCart().unwrap();

      // 3. Succès
      toast.success('✅ Commande créée ! Paiement à la livraison.');
      navigate('/order-success', { state: { orderId: result._id || result.id } });

    } catch (error) {
      // Message serveur quand il existe (stock insuffisant, code promo…),
      // sinon message générique : jamais « undefined » affiché au client.
      toast.error(messageFromApiError(error) || 'La commande n’a pas pu être enregistrée. Réessayez.');
    }
  };

  if (isCartLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FDFCF9] px-4">
        <Loader2
          className="animate-spin text-[#357A32] mb-4 h-8 w-8 sm:h-10 sm:w-10"
        />
        <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] sm:tracking-[0.3em] text-[#357A32]/60 text-center">
          Préparation de votre commande...
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-gray-800">
      {/* HEADER */}
      <section className="relative py-8 sm:py-12 md:py-20 bg-gray-50 border-b border-gray-100 mb-6 sm:mb-8 md:mb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center">
          <span className="inline-block px-3 py-1 rounded bg-[#357A32]/10 text-[#357A32] text-xs sm:text-sm md:text-base font-seasons tracking-[0.15em] sm:tracking-[0.2em] uppercase mb-3 sm:mb-4">
            Finalisation
          </span>
          <h1 className="text-2xl sm:text-3xl md:text-5xl lg:text-6xl font-serif text-[#4B2E05] mt-1 sm:mt-2 mb-3 sm:mb-4">
            Validation de la commande
          </h1>
          <div className="flex justify-center">
            <button
              onClick={() => navigate(-1)}
              className="flex items-center text-xs sm:text-sm md:text-base font-seasons uppercase tracking-[0.15em] sm:tracking-[0.2em] hover:text-[#357A32] transition-all group"
            >
              <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2 group-hover:-translate-x-1 transition-transform" />
              Retour au panier
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-8 md:py-16">
        {/* STEPPER */}
        <div className="flex justify-between max-w-xs sm:max-w-sm md:max-w-xl mx-auto mb-8 sm:mb-12 md:mb-20 relative px-2 sm:px-4">
          <div className="absolute top-5 sm:top-6 md:top-7 left-0 w-full h-[1px] bg-gray-100 -z-10" />
          {steps.map((step) => (
            <div key={step.id} className="flex flex-col items-center flex-1">
              <div
                className={`w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-xl sm:rounded-xl md:rounded-2xl flex items-center justify-center border transition-all duration-500 ${
                  currentStep >= step.id
                    ? 'bg-[#357A32] border-[#357A32] text-white shadow-lg shadow-[#357A32]/20'
                    : 'bg-white border-gray-100 text-gray-200'
                }`}
              >
                <step.icon
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px] md:w-5 md:h-5"
                  strokeWidth={1.5}
                />
              </div>
              <span
                className={`text-[10px] sm:text-xs md:text-sm lg:text-lg mt-1.5 sm:mt-2 md:mt-4 uppercase tracking-[0.05em] sm:tracking-[0.1em] font-serif text-center leading-tight ${
                  currentStep >= step.id
                    ? 'text-[#4B2E05] font-bold'
                    : 'text-gray-300'
                }`}
              >
                {step.name}
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8 md:gap-12 lg:gap-16">
          {/* FORMULAIRE */}
          <div className="lg:col-span-2 bg-white p-5 sm:p-8 md:p-10 lg:p-14 rounded-2xl sm:rounded-[2rem] md:rounded-[2.5rem] lg:rounded-[3.5rem] shadow-sm border border-gray-50">
            {/* ETAPE 1 : IDENTITÉ */}
            {currentStep === 1 && (
              <div className="space-y-6 sm:space-y-8 md:space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div className="flex items-center gap-3 sm:gap-4">
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-seasons text-[#4B2E05] whitespace-nowrap">
                    Vos informations
                  </h2>
                  <div className="h-[1px] flex-1 bg-gray-50" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 md:gap-8">
                  <div className="space-y-2 sm:space-y-3">
                    <label className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Prénom
                    </label>
                    <input
                      name="firstName"
                      placeholder="Ahmed"
                      required
                      onChange={handleInputChange}
                      value={formData.firstName}
                      className="w-full px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 md:py-5 bg-[#FDFCF9] rounded-xl sm:rounded-2xl border-none text-sm sm:text-base focus:ring-2 focus:ring-[#357A32]/10 transition-all"
                    />
                  </div>
                  <div className="space-y-2 sm:space-y-3">
                    <label className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Nom
                    </label>
                    <input
                      name="lastName"
                      placeholder="Ben Salem"
                      required
                      onChange={handleInputChange}
                      value={formData.lastName}
                      className="w-full px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 md:py-5 bg-[#FDFCF9] rounded-xl sm:rounded-2xl border-none text-sm sm:text-base focus:ring-2 focus:ring-[#357A32]/10 transition-all"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-2 sm:space-y-3">
                    <label className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Email
                    </label>
                    <input
                      name="email"
                      type="email"
                      placeholder="ahmed@mail.tn"
                      required
                      onChange={handleInputChange}
                      value={formData.email}
                      className="w-full px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 md:py-5 bg-[#FDFCF9] rounded-xl sm:rounded-2xl border-none text-sm sm:text-base focus:ring-2 focus:ring-[#357A32]/10 transition-all"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-2 sm:space-y-3">
                    <label className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Téléphone
                    </label>
                    <input
                      name="phone"
                      placeholder="+216 -- --- ---"
                      required
                      onChange={handleInputChange}
                      value={formData.phone}
                      className="w-full px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 md:py-5 bg-[#FDFCF9] rounded-xl sm:rounded-2xl border-none text-sm sm:text-base focus:ring-2 focus:ring-[#357A32]/10 transition-all"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ETAPE 2 : LIVRAISON */}
            {currentStep === 2 && (
              <div className="space-y-6 sm:space-y-8 md:space-y-10 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="flex items-center gap-3 sm:gap-4">
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-seasons text-[#4B2E05] whitespace-nowrap">
                    Livraison
                  </h2>
                  <div className="h-[1px] flex-1 bg-gray-50" />
                </div>
                <div className="space-y-4 sm:space-y-6">
                  <div className="relative">
                    <MapPin className="absolute left-4 sm:left-5 md:left-6 top-1/2 -translate-y-1/2 text-[#357A32]/40 w-4 h-4 sm:w-5 sm:h-5" />
                    <input
                      name="address"
                      placeholder="Adresse complète"
                      required
                      onChange={handleInputChange}
                      value={formData.address}
                      className="w-full pl-11 sm:pl-14 md:pl-16 pr-4 sm:pr-6 py-4 sm:py-5 md:py-6 bg-[#FDFCF9] rounded-xl sm:rounded-2xl font-seasons text-sm sm:text-base md:text-lg border-none focus:ring-2 focus:ring-[#357A32]/10"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 md:gap-8">
                    <input
                      name="city"
                      placeholder="Ville / Gouvernorat"
                      required
                      onChange={handleInputChange}
                      value={formData.city}
                      className="w-full px-4 sm:px-6 md:px-8 py-4 sm:py-5 md:py-6 bg-[#FDFCF9] rounded-xl sm:rounded-2xl border-none focus:ring-2 font-seasons text-sm sm:text-base md:text-lg"
                    />
                    <input
                      name="postalCode"
                      placeholder="Code postal"
                      required
                      onChange={handleInputChange}
                      value={formData.postalCode}
                      className="w-full px-4 sm:px-6 md:px-8 py-4 sm:py-5 md:py-6 bg-[#FDFCF9] rounded-xl sm:rounded-2xl border-none focus:ring-2 font-seasons text-sm sm:text-base md:text-lg"
                    />
                  </div>
                </div>

                {/* Info paiement */}
                <div className="mt-4 sm:mt-6 md:mt-8 p-4 sm:p-5 md:p-6 bg-[#357A32]/5 rounded-2xl sm:rounded-3xl border border-[#357A32]/10 flex items-start gap-3 sm:gap-4">
                  <CheckCircle className="text-[#357A32] shrink-0 w-5 h-5 sm:w-6 sm:h-6 mt-0.5" />
                  <div className="min-w-0">
                    <h4 className="font-bold text-[#4B2E05] mb-0.5 sm:mb-1 text-sm sm:text-base">
                      Paiement à la livraison
                    </h4>
                    <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                      Le règlement se fera en espèces ou par chèque directement
                      auprès du livreur lors de la réception de votre colis.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ÉTAPE 3 : PAIEMENT */}
            {currentStep === 3 && (
              <div className="space-y-6 sm:space-y-8 md:space-y-10 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="flex items-center gap-3 sm:gap-4">
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-seasons text-[#4B2E05] whitespace-nowrap">
                    Méthode de paiement
                  </h2>
                  <div className="h-[1px] flex-1 bg-gray-50" />
                </div>

                {/* COD Option */}
                <div className="p-5 sm:p-6 md:p-8 border-2 border-[#357A32] rounded-2xl sm:rounded-3xl bg-[#357A32]/5 flex items-start gap-4">
                  <div className="flex-1">
                    <h3 className="text-lg sm:text-xl font-bold text-[#357A32] mb-2">
                      💵 Paiement à la Livraison
                    </h3>
                    <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                      Payez directement au livreur lors de la réception de votre colis. Aucun paiement en ligne requis.
                    </p>
                    <ul className="mt-4 space-y-2 text-sm">
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-[#357A32]" />
                        <span>Frais de livraison affichés avant confirmation</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-[#357A32]" />
                        <span>Paiement sécurisé à la porte</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-[#357A32]" />
                        <span>Vérifiez votre colis avant de payer</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Info Box */}
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 sm:p-6">
                  <p className="text-sm sm:text-base text-blue-900 font-semibold">
                    ℹ️ Total à payer à la livraison : <span className="text-lg sm:text-xl text-[#357A32]">{total.toFixed(3)} DT</span>
                  </p>
                </div>
              </div>
            )}

            {/* ÉTAPE 4 : CONFIRMATION */}
            {currentStep === 4 && (
              <div className="space-y-6 sm:space-y-8 md:space-y-10 animate-in fade-in slide-in-from-right-4 duration-700 text-center">
                <div className="mx-auto w-16 h-16 sm:w-20 sm:h-20 bg-[#357A32]/10 rounded-full flex items-center justify-center mb-4">
                  <PackageCheck className="w-8 h-8 sm:w-10 sm:h-10 text-[#357A32]" />
                </div>

                <h2 className="text-2xl sm:text-3xl md:text-4xl font-seasons text-[#4B2E05]">
                  Prêt à Confirmer ?
                </h2>

                <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-md mx-auto">
                  Montant total à payer à la livraison
                </p>

                <div className="text-4xl sm:text-5xl font-bold text-[#357A32] my-6">
                  {total.toFixed(3)} DT
                </div>

                {/* Summary */}
                <div className="bg-gray-50 rounded-2xl p-4 sm:p-6 space-y-3 max-h-48 overflow-y-auto mb-6">
                  {items.map((item, idx: number) => (
                    <div key={idx} className="flex justify-between text-sm">
                      <span className="font-seasons text-gray-700">
                        {item.product.name} × {item.quantity}
                      </span>
                      <span className="font-bold">
                        {(getLineUnitPrice(item) * item.quantity).toFixed(3)} DT
                      </span>
                    </div>
                  ))}
                </div>

                <div className="text-xs sm:text-sm text-gray-500 leading-relaxed">
                  En confirmant, vous acceptez les <span className="text-[#357A32] font-semibold">conditions générales</span> de ROOT history.
                </div>
              </div>
            )}

            {/* BOUTONS DE NAVIGATION */}
            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center mt-2 pt-6 sm:pt-8 md:pt-10 border-t border-gray-50 gap-3 sm:gap-4 md:gap-6">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep(currentStep - 1)}
                  className="w-full sm:w-auto px-5 sm:px-6 md:px-8 py-3 sm:py-3.5 md:py-4 rounded-xl sm:rounded-2xl uppercase font-seasons text-xs sm:text-sm tracking-wider sm:tracking-widest flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden xs:inline">Retour</span>
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}

              {currentStep < 4 ? (
                <button
                  type="button"
                  disabled={currentStep === 1 && !canGoNext()}
                  onClick={() => setCurrentStep(currentStep + 1)}
                  className="w-full sm:w-auto bg-[#4B2E05] text-white px-8 sm:px-10 md:px-12 py-4 sm:py-5 md:py-6 rounded-xl sm:rounded-2xl font-black uppercase font-seasons text-sm sm:text-base md:text-lg tracking-wider sm:tracking-widest disabled:opacity-20 hover:bg-[#357A32] transition-all flex items-center justify-center gap-2 sm:gap-3"
                >
                  Suivant
                  <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isCreatingOrder}
                  onClick={handleSubmitOrder}
                  className="w-full sm:w-auto bg-[#357A32] text-white px-6 sm:px-10 md:px-14 py-4 sm:py-5 md:py-6 rounded-xl sm:rounded-2xl font-black uppercase text-xs sm:text-sm tracking-wider sm:tracking-widest hover:bg-[#4B2E05] shadow-2xl flex items-center justify-center gap-2 sm:gap-3 transition-all active:scale-95 disabled:opacity-40"
                >
                  {isCreatingOrder ? (
                    <>
                      <Loader2 className="animate-spin w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                      <span className="truncate">Création...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                      <span className="truncate">✅ Confirmer la commande</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* RÉSUMÉ À DROITE */}
          <div className="lg:col-span-1 order-first lg:order-last">
            <div className="bg-white p-5 sm:p-7 md:p-10 rounded-2xl sm:rounded-[2rem] md:rounded-[2.5rem] border border-gray-100 shadow-sm lg:sticky lg:top-10">
              <h3 className="font-seasons text-base sm:text-lg md:text-xl uppercase tracking-[0.15em] sm:tracking-[0.2em] md:tracking-[0.3em] mb-6 sm:mb-8 md:mb-10 text-center">
                Votre panier
              </h3>

              <div className="space-y-4 sm:space-y-5 md:space-y-6 max-h-[250px] sm:max-h-[300px] md:max-h-[400px] overflow-y-auto pr-1 sm:pr-2 scrollbar-thin">
                {items.map((item) => {
                  const product = item.product;
                  if (!product) return null;

                  return (
                    <div
                      key={product._id}
                      className="flex gap-3 sm:gap-4 items-center"
                    >
                      <img
                        src={product.images?.[0] || '/placeholder.png'}
                        className="w-10 h-10 sm:w-11 sm:h-11 md:w-12 md:h-12 rounded-lg sm:rounded-xl object-cover border border-gray-50 shrink-0"
                        alt={product.name}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-seasons text-sm sm:text-base md:text-lg text-[#4B2E05] truncate">
                          {product.name}
                        </p>
                        <p className="text-[10px] sm:text-xs text-[#357A32] font-bold">
                          {item.quantity} x{' '}
                          {(product.price ?? 0).toFixed(3)} DT
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 border-t border-gray-100 pt-6">
                <div className="flex gap-2 mb-4">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="Code Promo"
                    className="flex-1 px-4 py-2 bg-gray-50 rounded-xl border-none text-sm font-bold uppercase focus:ring-2 focus:ring-[#357A32]/20"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={isValidatingCoupon || !promoCode}
                    className="px-4 py-2 bg-[#4B2E05] text-white rounded-xl text-sm font-bold disabled:opacity-50"
                  >
                    {isValidatingCoupon ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Appliquer'}
                  </button>
                </div>
                {appliedCoupon && (
                  <div className="flex justify-between items-center text-sm mb-2 text-[#357A32]">
                    <span className="font-bold">Réduction ({appliedCoupon.code})</span>
                    <span className="font-bold">- {appliedCoupon.discount.toFixed(3)} DT</span>
                  </div>
                )}
                
                <div className="flex justify-between items-center text-xs sm:text-sm">
                  <span className="font-seasons">Sous-total</span>
                  <span className="font-bold">{subTotal.toFixed(3)} DT</span>
                </div>
                <div className="flex justify-between items-center text-xs sm:text-sm mt-2">
                  <span className="font-seasons">Livraison</span>
                  {shippingCost === 0 ? (
                    <span className="text-[#357A32] font-bold uppercase text-[9px] sm:text-[10px] tracking-wider bg-[#357A32]/5 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full">
                      Gratuite
                    </span>
                  ) : (
                    <span className="font-bold">{shippingCost.toFixed(3)} DT</span>
                  )}
                </div>
                <div className="flex justify-between items-end pt-3 mt-3 border-t border-gray-100">
                  <span className="text-xs sm:text-sm md:text-base font-seasons uppercase tracking-wider sm:tracking-widest text-[#4B2E05]">
                    Total à payer
                  </span>
                  <span className="text-xl sm:text-2xl font-seasons text-[#4B2E05]">
                    {total.toFixed(3)} DT
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RÉSUMÉ À DROITE */}
          <div className="lg:col-span-1 order-first lg:order-last">
            <div className="bg-white p-5 sm:p-7 md:p-10 rounded-2xl sm:rounded-[2rem] md:rounded-[2.5rem] border border-gray-100 shadow-sm lg:sticky lg:top-10">
              <h3 className="font-seasons text-base sm:text-lg md:text-xl uppercase tracking-[0.15em] sm:tracking-[0.2em] md:tracking-[0.3em] mb-6 sm:mb-8 md:mb-10 text-center">
                Votre panier
              </h3>

              <div className="space-y-4 sm:space-y-5 md:space-y-6 max-h-[250px] sm:max-h-[300px] md:max-h-[400px] overflow-y-auto pr-1 sm:pr-2 scrollbar-thin">
                {items.map((item) => {
                  const product = item.product;
                  if (!product) return null;

                  return (
                    <div
                      key={product._id}
                      className="flex gap-3 sm:gap-4 items-center"
                    >
                      <img
                        src={product.images?.[0] || '/placeholder.png'}
                        className="w-10 h-10 sm:w-11 sm:h-11 md:w-12 md:h-12 rounded-lg sm:rounded-xl object-cover border border-gray-50 shrink-0"
                        alt={product.name}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-seasons text-sm sm:text-base md:text-lg text-[#4B2E05] truncate">
                          {product.name}
                        </p>
                        <p className="text-[10px] sm:text-xs text-[#357A32] font-bold">
                          {item.quantity} x{' '}
                          {(product.price ?? 0).toFixed(3)} DT
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 border-t border-gray-100 pt-6">
                <div className="flex gap-2 mb-4">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="Code Promo"
                    className="flex-1 px-4 py-2 bg-gray-50 rounded-xl border-none text-sm font-bold uppercase focus:ring-2 focus:ring-[#357A32]/20"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={isValidatingCoupon || !promoCode}
                    className="px-4 py-2 bg-[#4B2E05] text-white rounded-xl text-sm font-bold disabled:opacity-50"
                  >
                    {isValidatingCoupon ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Appliquer'}
                  </button>
                </div>
                {appliedCoupon && (
                  <div className="flex justify-between items-center text-sm mb-2 text-[#357A32]">
                    <span className="font-bold">Réduction ({appliedCoupon.code})</span>
                    <span className="font-bold">- {appliedCoupon.discount.toFixed(3)} DT</span>
                  </div>
                )}

                <div className="flex justify-between items-center text-xs sm:text-sm">
                  <span className="font-seasons">Sous-total</span>
                  <span className="font-bold">{subTotal.toFixed(3)} DT</span>
                </div>
                <div className="flex justify-between items-center text-xs sm:text-sm mt-2">
                  <span className="font-seasons">Livraison</span>
                  {shippingCost === 0 ? (
                    <span className="text-[#357A32] font-bold uppercase text-[9px] sm:text-[10px] tracking-wider bg-[#357A32]/5 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full">
                      Gratuite
                    </span>
                  ) : (
                    <span className="font-bold">{shippingCost.toFixed(3)} DT</span>
                  )}
                </div>
                <div className="flex justify-between items-end pt-3 mt-3 border-t border-gray-100">
                  <span className="text-xs sm:text-sm md:text-base font-seasons uppercase tracking-wider sm:tracking-widest text-[#4B2E05]">
                    Total à payer
                  </span>
                  <span className="text-xl sm:text-2xl font-seasons text-[#4B2E05]">
                    {total.toFixed(3)} DT
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
