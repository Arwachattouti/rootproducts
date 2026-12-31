import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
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
  useValidateCouponMutation,
  useGetShippingSettingsQuery,
} from '../../state/apiService';
import {
  getLineUnitPrice,
  calculateCartSubtotal,
  cartLinesAreDistinct,
  computeShippingCost,
  getCartProductId,
  getUnavailableItemsCount,
  hasUsableShippingSettings,
  isDisplayableCartItem,
  isValidCartQuantity,
} from '../../utils/pricing';
import toast from 'react-hot-toast';
import { selectUser } from '../../state/slices/userSlice';
import ProductImage from '../../components/ProductImage';

const Checkout: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useSelector(selectUser);
  const { data: cart, isLoading: isCartLoading, isFetching: isCartFetching, isError: isCartError, refetch: refetchCart } = useGetCartQuery(undefined, { skip: !isAuthenticated });
  const storageKey = `root-checkout-attempt:${user?._id || user?.id || 'session'}`;
  const attemptKey = useRef<string | null>(null);
  const submitting = useRef(false);
  const [attemptConflict, setAttemptConflict] = useState(false);
  const [totalChanged, setTotalChanged] = useState(false);

  const getAttemptKey = () => {
    try { attemptKey.current ||= sessionStorage.getItem(storageKey); } catch { /* stockage indisponible */ }
    attemptKey.current ||= uuidv4();
    try { sessionStorage.setItem(storageKey, attemptKey.current); } catch { /* la clé reste en mémoire */ }
    return attemptKey.current;
  };
  const clearAttemptKey = () => {
    attemptKey.current = null;
    try { sessionStorage.removeItem(storageKey); } catch { /* stockage indisponible */ }
  };
  const hasPendingAttempt = () => {
    try { return Boolean(attemptKey.current || sessionStorage.getItem(storageKey)); }
    catch { return Boolean(attemptKey.current); }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const unavailableItemsCount = getUnavailableItemsCount(cart);
  const items = useMemo(() => (Array.isArray(cart?.items) ? cart.items : []).filter(isDisplayableCartItem), [cart]);

  // Un produit masqué, format, prix ou quantité manquant bloque le devis.
  const calculatedSubtotal = useMemo(() => calculateCartSubtotal(cart?.items), [cart]);
  const pricesAvailable = unavailableItemsCount === 0 && calculatedSubtotal !== null && Array.isArray(cart?.items) &&
    items.length === cart.items.length && cartLinesAreDistinct(cart.items);
  const subTotal = calculatedSubtotal ?? 0; // Sentinelle interne, jamais affichée ni envoyée si le panier est incomplet.

  const [promoCode, setPromoCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [validateCoupon, { isLoading: isValidatingCoupon }] = useValidateCouponMutation();
  // Le coupon doit être revalidé si le panier change dans un autre onglet.
  useEffect(() => setAppliedCoupon(null), [subTotal, pricesAvailable]);

  // C-02 : frais de livraison réels (réglages admin via /api/settings/shipping)
  const { data: shippingSettings, isFetching: isShippingFetching, isError: isShippingError, refetch: refetchShipping } = useGetShippingSettingsQuery();
  const shippingAmountsAvailable = !isShippingFetching && !isShippingError && hasUsableShippingSettings(shippingSettings);
  const quoteInputsAvailable = pricesAvailable && shippingAmountsAvailable;

  const discountedSubtotal = useMemo(() => {
    let t = subTotal;
    if (appliedCoupon) {
      t -= appliedCoupon.discount;
      if (t < 0) t = 0;
    }
    return Math.round(t * 1000) / 1000;
  }, [subTotal, appliedCoupon]);

  const shippingCost = useMemo(
    () => quoteInputsAvailable && hasUsableShippingSettings(shippingSettings)
      ? computeShippingCost(discountedSubtotal, shippingSettings.standardShippingCost, shippingSettings.freeShippingThreshold)
      : 0, // Jamais affiché ni confirmé tant que le devis est incomplet.
    [discountedSubtotal, quoteInputsAvailable, shippingSettings],
  );

  const total = useMemo(() => Math.round((discountedSubtotal + shippingCost) * 1000) / 1000, [discountedSubtotal, shippingCost]);
  const totalMillimes = Math.round(total * 1000);
  const amountsAvailable = quoteInputsAvailable && Number.isSafeInteger(totalMillimes) && totalMillimes >= 0 && totalMillimes <= 999_999_999_999;

  const [currentStep, setCurrentStep] = useState(1);
  const [createOrder, { isLoading: isCreatingOrder }] = useCreateOrderMutation();

  const [formData, setFormData] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    email: user?.email || '',
    phone: user?.phone || '',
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
    if (!promoCode.trim() || !pricesAvailable) return;
    try {
      const result = await validateCoupon({ code: promoCode, orderValue: subTotal }).unwrap();
      setAppliedCoupon({ code: result.couponCode, discount: Math.round(result.discountAmount * 1000) / 1000 });
      toast.success(result.message);
    } catch (caught) {
      const error = caught as { data?: { message?: string } };
      toast.error(error.data?.message || 'Code promo invalide');
      setAppliedCoupon(null);
    }
  };

  const steps = [
    { id: 1, name: 'Identité', icon: User },
    { id: 2, name: 'Livraison', icon: Truck },
    { id: 3, name: 'Paiement', icon: DollarSign },
    { id: 4, name: 'Confirmation', icon: CheckCircle },
  ];

  const validateIdentity = () => {
    const first = formData.firstName.trim();
    const last = formData.lastName.trim();
    const email = formData.email.trim();
    const phone = formData.phone.trim();
    if (!first || first.length > 80 || !last || last.length > 80 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
        phone.length < 6 || phone.length > 30) {
      toast.error('Renseignez votre nom, un e-mail valide et un numéro de téléphone.');
      return false;
    }
    return true;
  };

  const validateAddress = () => {
    const street = formData.address.trim();
    const city = formData.city.trim();
    if (street.length < 5 || street.length > 100 || city.length < 2 || city.length > 50 ||
        !/^\d{4}$/.test(formData.postalCode.trim())) {
      toast.error('Indiquez une adresse complète et un code postal à 4 chiffres.');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (currentStep === 1 && !validateIdentity()) return;
    if (currentStep === 2 && !validateAddress()) return;
    setCurrentStep((step) => step + 1);
  };

  const handleSubmitOrder = async () => {
    if (submitting.current || isCreatingOrder) return;
    if (!validateIdentity() || !validateAddress()) return;
    if (!items.length) {
      toast.error('Votre panier est vide.');
      return;
    }
    if (!amountsAvailable || isCartFetching || isCartError) {
      toast.error('Le panier ou les frais de livraison sont indisponibles. Réessayez.');
      return;
    }
    const expectedTotalMillimes = Math.round(total * 1000);
    if (!Number.isSafeInteger(expectedTotalMillimes) || expectedTotalMillimes < 0 || expectedTotalMillimes > 999_999_999_999) {
      toast.error('Le total est invalide. Vérifiez votre panier.');
      return;
    }

    setTotalChanged(false);
    submitting.current = true;
    try {
      const orderPayload = {
        items: items.map((item) => ({
          product: getCartProductId(item.product)!,
          quantity: item.quantity,
          variationId: item.variationId || undefined,
        })),
        shippingAddress: {
          street: formData.address.trim(),
          city: formData.city.trim(),
          postalCode: formData.postalCode.trim(),
          country: formData.country.trim(),
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
        },
        couponCode: appliedCoupon?.code,
        // Une confirmation en millièmes, jamais utilisée comme prix serveur.
        expectedTotalMillimes,
        // La même clé est conservée après une réponse incertaine ou un rechargement.
        idempotencyKey: getAttemptKey(),
      };

      // La RPC enregistre la commande et retire atomiquement les lignes
      // commandées. Une erreur de vidage ne peut donc pas masquer un succès.
      const order = await createOrder(orderPayload).unwrap();
      const orderId = order._id || order.id;
      if (!orderId) throw new Error('Référence de commande absente');
      clearAttemptKey();
      toast.success('Commande enregistrée. Paiement à la livraison.');
      navigate('/order-success', {
        replace: true,
        state: { orderId, orderNumber: order.orderNumber, total: Number(order.total), wasReplayed: order.wasReplayed },
      });
    } catch (caught) {
      const error = caught as { status?: number | string; data?: { message?: string; code?: string; errors?: Array<{ message?: string }> } };
      if (error.status === 401) {
        toast.error('Votre session a expiré. Reconnectez-vous pour continuer.');
        navigate('/login', { state: { from: { pathname: '/paiement' } } });
      } else if (error.data?.code === 'ORDER_IDEMPOTENCY_CONFLICT') {
        setAttemptConflict(true);
        toast.error('Consultez vos commandes avant de recommencer.');
      } else if (error.data?.code === 'ORDER_TOTAL_CHANGED' || error.data?.code === 'ORDER_TOTAL_CONFIRMATION_REQUIRED' || error.data?.code === 'PRODUCT_PRICE_UNAVAILABLE') {
        setAppliedCoupon(null);
        setTotalChanged(true);
        void refetchCart();
        void refetchShipping();
        toast.error('Le total doit être vérifié avant une nouvelle confirmation.');
      } else if (error.data?.code === 'SHIPPING_SETTINGS_UNAVAILABLE') {
        void refetchShipping();
        toast.error('Les frais de livraison sont indisponibles. Réessayez plus tard.');
      } else if (typeof error.status !== 'number' || error.status >= 500) {
        toast.error('Confirmation incertaine : réessayez sans modifier votre commande ou consultez vos commandes.');
      } else {
        toast.error(error.data?.errors?.[0]?.message || error.data?.message || 'Impossible de créer la commande.');
      }
    } finally {
      submitting.current = false;
    }
  };

  if (isCartLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FDFCF9] px-4">
        <Loader2 className="animate-spin text-[#357A32] mb-4 h-8 w-8 sm:h-10 sm:w-10" />
        <span className="text-center text-xs font-bold text-[#357A32]/60">Préparation de votre commande...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <div className="p-12 text-center"><Link to="/login" state={{ from: { pathname: '/paiement' } }} className="font-semibold text-[#357A32] underline">Connectez-vous pour finaliser votre commande.</Link></div>;
  }

  if (isCartError) {
    return (
      <div role="alert" className="p-12 text-center">
        <p>Impossible de charger votre panier.</p>
        <button type="button" onClick={() => refetchCart()} className="mt-4 rounded-xl bg-[#357A32] px-5 py-3 text-white">Réessayer</button>
      </div>
    );
  }

  if (!cart || !Array.isArray(cart.items) || unavailableItemsCount === null) {
    return <div role="alert" className="p-12 text-center">
      <p>Impossible de vérifier toutes les lignes de votre panier. Aucun total ne peut être confirmé.</p>
      <button type="button" onClick={() => refetchCart()} className="mt-4 rounded-xl bg-[#357A32] px-5 py-3 text-white">Actualiser le panier</button>
    </div>;
  }

  if (unavailableItemsCount > 0) {
    return <div role="alert" className="p-12 text-center">
      <p>Votre panier contient des articles indisponibles. Retirez-les avant de confirmer une commande.</p>
      <Link to="/panier" className="mt-4 inline-block rounded-xl bg-[#357A32] px-5 py-3 text-white">Retour au panier</Link>
    </div>;
  }

  if (!items.length && cart.items.length > 0) {
    return <div role="alert" className="p-12 text-center">
      <p>Les produits du panier sont indisponibles. Aucun total ne peut être confirmé.</p>
      <button type="button" onClick={() => refetchCart()} className="mt-4 rounded-xl bg-[#357A32] px-5 py-3 text-white">Actualiser le panier</button>
    </div>;
  }

  if (!items.length) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4 text-center">
        <div>
          <h1 className="font-seasons text-3xl text-[#4B2E05]">Votre panier est vide</h1>
          {hasPendingAttempt() && <p className="mt-4 max-w-md text-gray-600">Une tentative précédente a peut-être été enregistrée. Consultez vos commandes avant de recommencer.</p>}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/mes-commandes" className="rounded-xl bg-[#357A32] px-5 py-3 font-semibold text-white">Mes commandes</Link>
            <Link to="/products" className="rounded-xl border border-[#d9d3c7] px-5 py-3 text-[#4B2E05]">Retour à la boutique</Link>
          </div>
        </div>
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
        {totalChanged && (
          <div role="alert" className="mb-8 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
            Le total a changé ou doit être confirmé à nouveau. Cette tentative n’a pas créé de commande : vérifiez le panier et les frais, réappliquez votre code promo si nécessaire, puis confirmez de nouveau. Si vous avez essayé depuis un autre onglet, consultez aussi vos commandes.
          </div>
        )}
        {attemptConflict && (
          <div role="alert" className="mb-8 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
            <p className="font-bold">Une tentative précédente peut déjà avoir été enregistrée.</p>
            <p className="mt-2">Vérifiez vos commandes avant toute nouvelle tentative pour éviter un doublon.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link to="/mes-commandes" className="rounded-lg bg-[#357A32] px-4 py-2 font-semibold text-white">Consulter mes commandes</Link>
              <button type="button" onClick={() => { clearAttemptKey(); setAttemptConflict(false); }} className="rounded-lg border border-amber-600 px-4 py-2 font-semibold">J’ai vérifié, recommencer</button>
            </div>
          </div>
        )}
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
                    <label htmlFor="checkout-firstName" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Prénom
                    </label>
                    <input
                      id="checkout-firstName"
                      name="firstName"
                      placeholder="Ahmed"
                      required
                      onChange={handleInputChange}
                      value={formData.firstName}
                      className="w-full px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 md:py-5 bg-[#FDFCF9] rounded-xl sm:rounded-2xl border-none text-sm sm:text-base focus:ring-2 focus:ring-[#357A32]/10 transition-all"
                    />
                  </div>
                  <div className="space-y-2 sm:space-y-3">
                    <label htmlFor="checkout-lastName" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Nom
                    </label>
                    <input
                      id="checkout-lastName"
                      name="lastName"
                      placeholder="Ben Salem"
                      required
                      onChange={handleInputChange}
                      value={formData.lastName}
                      className="w-full px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 md:py-5 bg-[#FDFCF9] rounded-xl sm:rounded-2xl border-none text-sm sm:text-base focus:ring-2 focus:ring-[#357A32]/10 transition-all"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-2 sm:space-y-3">
                    <label htmlFor="checkout-email" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Email
                    </label>
                    <input
                      id="checkout-email"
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
                    <label htmlFor="checkout-phone" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Téléphone
                    </label>
                    <input
                      id="checkout-phone"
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
                      aria-label="Adresse complète"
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
                      aria-label="Ville / Gouvernorat"
                      name="city"
                      placeholder="Ville / Gouvernorat"
                      required
                      onChange={handleInputChange}
                      value={formData.city}
                      className="w-full px-4 sm:px-6 md:px-8 py-4 sm:py-5 md:py-6 bg-[#FDFCF9] rounded-xl sm:rounded-2xl border-none focus:ring-2 font-seasons text-sm sm:text-base md:text-lg"
                    />
                    <input
                      aria-label="Code postal"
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
                      Le règlement est prévu à la livraison.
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
                      Le règlement est prévu à la livraison. Aucun paiement en ligne n’est requis.
                    </p>
                    <ul className="mt-4 space-y-2 text-sm">
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-[#357A32]" />
                        <span>Frais de livraison affichés avant confirmation</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Info Box */}
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 sm:p-6">
                  <p className="text-sm sm:text-base text-blue-900 font-semibold">
                    ℹ️ Total à payer à la livraison : <span className="text-lg sm:text-xl text-[#357A32]">{amountsAvailable ? `${total.toFixed(3)} DT` : 'Indisponible'}</span>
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
                  {amountsAvailable ? `${total.toFixed(3)} DT` : 'Indisponible'}
                </div>

                {/* Summary */}
                <div className="bg-gray-50 rounded-2xl p-4 sm:p-6 space-y-3 max-h-48 overflow-y-auto mb-6">
                  {items.map((item, index) => {
                    const variation = Array.isArray(item.product.variations)
                      ? item.product.variations.find((entry) => entry?._id === item.variationId) : undefined;
                    const weight = typeof variation?.weight === 'string' ? variation.weight : '';
                    const unitPrice = getLineUnitPrice(item);
                    const quantityValid = isValidCartQuantity(item.quantity);
                    return (
                      <div key={JSON.stringify([getCartProductId(item.product), typeof item.variationId === 'string' ? item.variationId : '', index])} className="flex justify-between text-sm">
                        <span className="font-seasons text-gray-700">
                          {item.product.name}{weight ? ` (${weight})` : ''} × {quantityValid ? item.quantity : 'quantité indisponible'}
                        </span>
                        <span className="font-bold">
                          {unitPrice === null || !quantityValid
                            ? 'Prix indisponible' : `${(unitPrice * item.quantity).toFixed(3)} DT`}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="text-xs sm:text-sm text-gray-500 leading-relaxed">
                  Vérifiez les informations de votre commande avant de confirmer.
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
                  onClick={handleNext}
                  className="w-full sm:w-auto bg-[#4B2E05] text-white px-8 sm:px-10 md:px-12 py-4 sm:py-5 md:py-6 rounded-xl sm:rounded-2xl font-black uppercase font-seasons text-sm sm:text-base md:text-lg tracking-wider sm:tracking-widest disabled:opacity-20 hover:bg-[#357A32] transition-all flex items-center justify-center gap-2 sm:gap-3"
                >
                  Suivant
                  <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isCreatingOrder || isCartFetching || isCartError || !amountsAvailable || attemptConflict}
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
                {items.map((item, index) => {
                  const product = item.product;
                  if (!product) return null;
                  const unitPrice = getLineUnitPrice(item);

                  return (
                    <div
                      key={JSON.stringify([getCartProductId(product), typeof item.variationId === 'string' ? item.variationId : '', index])}
                      className="flex gap-3 sm:gap-4 items-center"
                    >
                      <ProductImage
                        src={Array.isArray(product.images) && typeof product.images[0] === 'string' ? product.images[0] : undefined}
                        className="w-10 h-10 sm:w-11 sm:h-11 md:w-12 md:h-12 rounded-lg sm:rounded-xl object-cover border border-gray-50 shrink-0"
                        alt={product.name}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-seasons text-sm sm:text-base md:text-lg text-[#4B2E05] truncate">
                          {product.name}
                        </p>
                        <p className="text-[10px] sm:text-xs text-[#357A32] font-bold">
                          {isValidCartQuantity(item.quantity) ? item.quantity : 'Quantité indisponible'} × {unitPrice === null ? 'Prix indisponible' : `${unitPrice.toFixed(3)} DT`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 border-t border-gray-100 pt-6">
                {!pricesAvailable && <div role="alert" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                  Un produit, prix, format ou quantité du panier est indisponible. <button type="button" onClick={() => refetchCart()} className="font-bold underline">Actualiser le panier</button>
                </div>}
                {!isShippingFetching && !shippingAmountsAvailable && (
                  <div role="alert" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                    Frais de livraison indisponibles. <button type="button" onClick={() => refetchShipping()} className="font-bold underline">Réessayer</button>
                  </div>
                )}
                {quoteInputsAvailable && !amountsAvailable && <div role="alert" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Le total est invalide ou dépasse la limite de commande. Vérifiez votre panier.</div>}
                {isShippingFetching && <p className="mb-4 text-sm text-gray-500">Chargement des frais de livraison…</p>}
                <div className="flex gap-2 mb-4">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="Code Promo"
                    className="min-w-0 flex-1 px-3 py-2 bg-gray-50 rounded-xl border-none text-sm font-bold uppercase focus:ring-2 focus:ring-[#357A32]/20"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={isValidatingCoupon || !promoCode || !pricesAvailable}
                    className="shrink-0 px-3 py-2 bg-[#4B2E05] text-white rounded-xl text-sm font-bold disabled:opacity-50"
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
                  <span className="font-bold">{pricesAvailable ? `${subTotal.toFixed(3)} DT` : 'Indisponible'}</span>
                </div>
                <div className="flex justify-between items-center text-xs sm:text-sm mt-2">
                  <span className="font-seasons">Livraison</span>
                  {!amountsAvailable ? (
                    <span className="font-bold">Indisponible</span>
                  ) : shippingCost === 0 ? (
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
                    {amountsAvailable ? `${total.toFixed(3)} DT` : 'Indisponible'}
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
