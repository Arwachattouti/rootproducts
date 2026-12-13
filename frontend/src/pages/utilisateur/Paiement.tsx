import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

import { useSelector } from 'react-redux';
import {
  useGetCartQuery,
  useCreateOrderMutation,
  useClearCartMutation,
  useValidateCouponMutation,
  useGetShippingSettingsQuery,
  useRegisterMutation,
  useUpdateCartMutation,
  useGetProfileQuery,
} from '../../state/apiService';
import {
  getLineUnitPrice,
  computeShippingCostForMethod,
  remainingForFreeShipping,
  formatDinars,
  FALLBACK_FREE_SHIPPING_THRESHOLD,
  type ShippingMethod,
} from '../../utils/pricing';
import { GOVERNORATES } from '../../utils/governorates';
import type { Cart, CartItem } from '../../types';
import { normalizeTunisianPhone, formatTunisianPhone } from '../../utils/phone';
import { isStrongPassword } from '../../utils/password';
import { selectUser } from '../../state/slices/userSlice';
import {
  clearGuestCart,
  guestCartCount,
  hasGuestCart,
  mergeGuestCartIntoAccount,
  suspendGuestCartBridge,
  resumeGuestCartBridge,
} from '../../utils/guestCart';
import toast from 'react-hot-toast';
import { messageFromApiError } from '../../utils/apiError';
import ProductImage from '../../components/ProductImage';

const Checkout: React.FC = () => {
  const navigate = useNavigate();
  // P0-3 : un visiteur peut arriver ici avec un panier local. Il crée son
  // compte à l'étape 1 (aucune commande invitée, décision du 11/12/2026).
  const { isAuthenticated, user } = useSelector(selectUser);
  const { data: cart, isLoading: isCartLoading } = useGetCartQuery(undefined, {
    skip: !isAuthenticated,
  });
  const [updateCart] = useUpdateCartMutation();

  // `null` = pas encore fusionné, `[]` = fusionné mais vide : on distingue les
  // deux pour ne jamais calculer un total avant que le panier soit côté serveur.
  const [mergedGuestCart, setMergedGuestCart] = useState<CartItem[] | null>(
    isAuthenticated ? null : [],
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Fusion dès l'arrivée si le visiteur est déjà connecté mais garde un panier
  // local (onglet resté ouvert, connexion dans un autre onglet).
  useEffect(() => {
    if (!isAuthenticated || !hasGuestCart()) return;
    suspendGuestCartBridge();
    mergeGuestCartIntoAccount<Cart>(updateCart)
      .then(({ cart: merged, failed }) => {
        setMergedGuestCart((merged?.items ?? []).filter((item) => Boolean(item.product)));
        if (failed.length > 0) {
          toast.error(
            'Certains articles de votre panier n’ont pas pu être ajoutés : stock épuisé ou produit retiré.',
          );
        }
      })
      .finally(() => resumeGuestCartBridge());
  }, [isAuthenticated, updateCart]);

  const items = useMemo(() => {
    if (mergedGuestCart && mergedGuestCart.length > 0) return mergedGuestCart;
    return (cart?.items ?? []).filter((item) => Boolean(item.product));
  }, [cart, mergedGuestCart]);

  // P0-3 : visiteur sans compte → le tunnel reste accessible, la commande ne
  // part que si le panier local contient au moins une ligne.
  const guestLineCount = guestCartCount();

  // C-03 : prix de la variante choisie quand applicable
  const subTotal = useMemo(() => {
    return items.reduce((acc: number, item) => {
      return acc + getLineUnitPrice(item) * (item.quantity || 0);
    }, 0);
  }, [items]);

  const [promoCode, setPromoCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [validateCoupon, { isLoading: isValidatingCoupon }] = useValidateCouponMutation();

  // C-02 / P0-7 : frais de livraison réels (réglages admin via /api/settings/shipping)
  const { data: shippingSettings } = useGetShippingSettingsQuery();
  const freeShippingThreshold =
    shippingSettings?.freeShippingThreshold ?? FALLBACK_FREE_SHIPPING_THRESHOLD;
  // Étape clé P0-7 : le réglage « express » de l'admin est enfin proposé et facturé.
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>('standard');

  const discountedSubtotal = useMemo(() => {
    let t = subTotal;
    if (appliedCoupon) {
      t -= appliedCoupon.discount;
      if (t < 0) t = 0;
    }
    return t;
  }, [subTotal, appliedCoupon]);

  const shippingCost = useMemo(
    () => computeShippingCostForMethod(discountedSubtotal, shippingMethod, shippingSettings),
    [discountedSubtotal, shippingMethod, shippingSettings],
  );

  const total = useMemo(() => discountedSubtotal + shippingCost, [discountedSubtotal, shippingCost]);

  // « Plus que X DT pour la livraison gratuite » : seulement en standard, et
  // seulement quand la livraison n'est pas déjà offerte. Même règle que le
  // panier (`utils/pricing`), donc les deux écrans ne peuvent pas diverger.
  const freeShippingGap = useMemo(
    () =>
      shippingMethod === 'standard'
        ? remainingForFreeShipping(discountedSubtotal, freeShippingThreshold)
        : null,
    [discountedSubtotal, shippingMethod, freeShippingThreshold],
  );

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
    // P0-2 : liste fermée des 24 gouvernorats, plus de saisie libre.
    governorate: '',
    postalCode: '',
    country: 'Tunisie',
    // P0-3 : mot de passe du compte créé en une étape (visiteur uniquement).
    password: '',
    confirmPassword: '',
  });

  // P0-1 : le destinataire peut différer du titulaire du compte.
  const [recipient, setRecipient] = useState({
    name: '',
    phone: '',
    sameAsAccount: true,
  });

  const [registerAccount, { isLoading: isRegistering }] = useRegisterMutation();

  // Identité connue (session en cours) : on la préremplit une seule fois pour
  // ne jamais écraser une saisie. `user._id` sert de repère de changement.
  const prefilledFor = useRef<string | null>(null);
  // P1-11 : l'adresse enregistrée dans le compte est lue ici pour être
  // proposée. La session (`user`) ne la porte pas : seule `/api/users/profile`
  // la renvoie. Sans cet appel, le client ressaisissait son adresse à chaque
  // commande — c'était exactement le constat de l'audit.
  const { data: profile } = useGetProfileQuery(undefined, { skip: !isAuthenticated });
  useEffect(() => {
    if (!isAuthenticated || !user?._id || prefilledFor.current === user._id) return;
    prefilledFor.current = user._id;
    setFormData((prev) => ({
      ...prev,
      firstName: prev.firstName || user.firstName || '',
      lastName: prev.lastName || user.lastName || '',
      email: prev.email || user.email || '',
      phone: prev.phone || user.phone || '',
    }));
  }, [isAuthenticated, user]);

  /**
   * Préremplissage de l'adresse de livraison depuis le carnet du compte.
   *
   * Règles : on ne remplit que les champs **encore vides** (une saisie en
   * cours ne doit jamais être écrasée), on ne remplit jamais pour un visiteur,
   * et le gouvernorat n'est repris que s'il fait partie de la liste fermée —
   * une valeur héritée ou fautive laisserait le tunnel bloqué à l'étape 2.
   */
  const addressPrefilledFor = useRef<string | null>(null);
  useEffect(() => {
    if (!isAuthenticated || (!profile?._id && !profile?.id)) return;
    const accountId = String(profile?._id || profile?.id);
    if (addressPrefilledFor.current === accountId) return;
    const saved = profile?.address;
    if (!saved) return;
    addressPrefilledFor.current = accountId;

    const governorate = saved.governorate && (GOVERNORATES as readonly string[]).includes(saved.governorate)
      ? saved.governorate
      : '';
    setFormData((prev) => ({
      ...prev,
      address: prev.address || saved.street || '',
      city: prev.city || saved.city || '',
      postalCode: prev.postalCode || saved.postalCode || '',
      governorate: prev.governorate || governorate,
    }));
  }, [isAuthenticated, profile]);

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
    if (currentStep !== 1) return true;
    if (!formData.firstName || !formData.lastName || !formData.email) return false;
    // P0-1 : le téléphone est désormais vérifié, pas seulement « non vide ».
    if (!normalizeTunisianPhone(formData.phone)) return false;
    if (!isAuthenticated) {
      // P0-3 : compte créé en une étape, avec la même exigence de mot de passe
      // que la page d'inscription (8 caractères, 1 majuscule, 1 chiffre, 1 spécial).
      if (!formData.password || formData.password !== formData.confirmPassword) return false;
      if (!isStrongPassword(formData.password)) return false;
    }
    return true;
  };

  const canGoToPayment = () =>
    Boolean(formData.address && formData.city && formData.governorate && formData.postalCode);

  /**
   * P0-3 : crée le compte du visiteur à l'étape 1, sans quitter le tunnel, puis
   * y transfère le panier local (le serveur revérifie prix et stock). Le pont
   * global est suspendu pendant l'opération pour ne pas fusionner deux fois.
   */
  const ensureAccount = async (): Promise<{
    ok: boolean;
    /** Panier tel que le serveur l'a accepté après fusion (visiteur seulement). */
    cart?: CartItem[];
  }> => {
    if (isAuthenticated) return { ok: true };
    const phone = normalizeTunisianPhone(formData.phone);
    if (!phone) {
      toast.error('Numéro de téléphone invalide (exemple : 98 123 456).');
      return { ok: false };
    }
    try {
      suspendGuestCartBridge();
      await registerAccount({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        phone,
        confirmPassword: formData.confirmPassword,
      }).unwrap();
      if (hasGuestCart()) {
        const { failed, cart } = await mergeGuestCartIntoAccount<Cart>(updateCart);
        resumeGuestCartBridge();
        if (failed.length > 0 || !cart) {
          toast.error(
            'Certains articles n’ont pas pu être ajoutés (stock épuisé ou produit retiré) : vérifiez votre panier avant de confirmer.',
          );
          navigate('/panier');
          return { ok: false };
        }
        return {
          ok: true,
          cart: (cart.items ?? []).filter((item) => Boolean(item.product)),
        };
      }
      resumeGuestCartBridge();
      return { ok: true };
    } catch (error) {
      resumeGuestCartBridge();
      clearGuestCart();
      const message = messageFromApiError(error, '');
      if (/existe déjà|already/i.test(message)) {
        toast.error('Un compte existe déjà avec cet e-mail : connectez-vous pour continuer.');
        navigate('/login', { state: { from: '/paiement' } });
        return { ok: false };
      }
      toast.error(
        message ||
          'Le compte n’a pas pu être créé. Vérifiez le mot de passe (8 caractères, une majuscule, un chiffre, un caractère spécial).',
      );
      return { ok: false };
    }
  };

  /**
   * « Suivant » : pour un visiteur, l'étape 1 crée le compte et transfère le
   * panier conservé. À partir de l'étape 2, tout est côté serveur : les frais,
   * le récapitulatif et le total affichés sont ceux qui seront facturés.
   */
  const handleNext = async () => {
    if (currentStep !== 1 || isAuthenticated) {
      setCurrentStep(currentStep + 1);
      return;
    }
    if (!canGoNext()) return;
    const account = await ensureAccount();
    if (!account.ok) return;
    if (account.cart) {
      setMergedGuestCart(account.cart.filter((item) => Boolean(item.product)));
    }
    setCurrentStep(2);
  };

  // ✅ Création de la commande avec idempotencyKey + COD
  const handleSubmitOrder = async () => {
    if (!canGoToPayment()) {
      toast.error('Adresse de livraison incomplète : rue, ville, gouvernorat et code postal sont nécessaires.');
      setCurrentStep(2);
      return;
    }
    const accountPhone = normalizeTunisianPhone(formData.phone);
    if (!accountPhone) {
      toast.error('Numéro de téléphone invalide (exemple : 98 123 456).');
      setCurrentStep(1);
      return;
    }
    const recipientPhone = recipient.sameAsAccount
      ? accountPhone
      : normalizeTunisianPhone(recipient.phone);
    if (!recipientPhone) {
      toast.error('Numéro de téléphone du destinataire invalide (exemple : 98 123 456).');
      setCurrentStep(2);
      return;
    }
    const recipientName = recipient.sameAsAccount
      ? `${formData.firstName} ${formData.lastName}`.trim()
      : recipient.name.trim();
    if (recipientName.length < 2) {
      toast.error('Indiquez le nom du destinataire.');
      setCurrentStep(2);
      return;
    }

    const idempotencyKey = uuidv4(); // ✅ Clé unique pour chaque tentative

    // P0-3 : pour un visiteur, le panier local n'est côté serveur qu'après la
    // création du compte. `ensureAccount` renvoie alors le panier fusionné tel
    // que le serveur l'a accepté (prix et stock revérifiés) : c'est lui qui est
    // commandé, et non les lignes d'affichage, pour qu'aucun montant ne diffère.
    let lines = items;

    try {
      // P0-3 : le compte est créé ici même, une seule fois, avant la commande.
      const account = await ensureAccount();
      if (!account.ok) return;
      if (account.cart) lines = account.cart;

      const linesSubtotal = lines.reduce(
        (acc, item) => acc + getLineUnitPrice(item) * (item.quantity || 0),
        0,
      );
      const linesAfterDiscount = Math.max(
        0,
        linesSubtotal - (appliedCoupon?.discount || 0),
      );
      const linesShipping = computeShippingCostForMethod(
        linesAfterDiscount,
        shippingMethod,
        shippingSettings,
      );

      const orderPayload = {
        items: lines.map((item) => ({
          product: item.product._id,
          name: item.product.name,
          quantity: item.quantity,
          price: getLineUnitPrice(item),
          image: item.product.images?.[0] || '',
          variationId: item.variationId || undefined,
        })),
        shippingAddress: {
          address: formData.address,
          city: formData.city,
          governorate: formData.governorate,
          postalCode: formData.postalCode,
          country: formData.country,
        },
        // P0-1 : destinataire réel, tel que saisi au tunnel.
        customerName: recipientName,
        customerPhone: recipientPhone,
        // P0-7 : mode choisi ; le serveur recalcule les frais avec la même règle.
        shippingMethod,
        couponCode: appliedCoupon?.code,
        discountApplied: appliedCoupon?.discount || 0,
        idempotencyKey, // ✅ NOUVEAU - Prévient les doublons
      };

      // Le total affiché doit être celui qui sera facturé : si la fusion du
      // panier a changé les lignes, on prévient avant d'envoyer la commande.
      if (Math.abs(linesSubtotal + linesShipping - total) > 0.001) {
        toast.error(
          `Le contenu de votre panier a été mis à jour : total ${formatDinars(
            linesSubtotal + linesShipping,
          )} au lieu de ${formatDinars(total)}. Vérifiez puis confirmez.`,
        );
        navigate('/panier');
        return;
      }

      // 1. Créer la commande
      const result = await createOrder(orderPayload).unwrap();

      // 2. Vider le panier
      await clearCart().unwrap();

      // 3. Succès
      toast.success('Commande enregistrée. Paiement à la livraison.');
      navigate('/order-success', { state: { orderId: result._id || result.id } });

    } catch (error) {
      // Message serveur quand il existe (stock insuffisant, code promo…),
      // sinon message générique : jamais « undefined » affiché au client.
      toast.error(messageFromApiError(error) || 'La commande n’a pas pu être enregistrée. Réessayez.');
    }
  };

  if (isCartLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-creme px-4">
        <Loader2
          className="animate-spin text-olive mb-4 h-8 w-8 sm:h-10 sm:w-10"
        />
        <span className="text-[10px] sm:text-xs font-black uppercase tracking-[0.2em] sm:tracking-[0.3em] text-olive/60 text-center">
          Préparation de votre commande...
        </span>
      </div>
    );
  }

  // Panier vide : ni connecté sans lignes, ni visiteur sans panier local.
  const knownEmpty =
    (isAuthenticated && items.length === 0) ||
    (!isAuthenticated && guestLineCount === 0);
  if (knownEmpty) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-creme">
        <div className="max-w-md text-center">
          <h1 className="text-2xl sm:text-3xl font-seasons text-cacao mb-3">
            Votre panier est vide
          </h1>
          <p className="text-sm sm:text-base text-cacao/85 mb-6">
            Ajoutez au moins un produit pour préparer votre commande. Vous pourrez créer
            votre compte ici même, au moment de valider.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-cacao text-white font-bold uppercase tracking-widest text-xs sm:text-sm hover:bg-olive transition-colors"
          >
            Voir la boutique
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-gray-800">
      {/* HEADER */}
      <section className="relative py-8 sm:py-12 md:py-20 bg-gray-50 border-b border-gray-100 mb-6 sm:mb-8 md:mb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center">
          <span className="inline-block px-3 py-1 rounded bg-olive/10 text-olive text-xs sm:text-sm md:text-base font-seasons tracking-[0.15em] sm:tracking-[0.2em] uppercase mb-3 sm:mb-4">
            Finalisation
          </span>
          <h1 className="text-2xl sm:text-3xl md:text-5xl lg:text-6xl font-serif text-cacao mt-1 sm:mt-2 mb-3 sm:mb-4">
            Validation de la commande
          </h1>
          <div className="flex justify-center">
            <button type="button"
              onClick={() => navigate(-1)}
              className="flex items-center text-xs sm:text-sm md:text-base font-seasons uppercase tracking-[0.15em] sm:tracking-[0.2em] hover:text-olive transition-all group"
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
                    ? 'bg-olive border-olive text-white shadow-lg shadow-olive/20'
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
                    ? 'text-cacao font-bold'
                    : 'text-gray-500'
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
            {/* ETAPE 1 : IDENTITÉ (+ compte en une étape si nécessaire) */}
            {currentStep === 1 && (
              <div className="space-y-6 sm:space-y-8 md:space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div className="flex items-center gap-3 sm:gap-4">
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-seasons text-cacao whitespace-nowrap">
                    Vos informations
                  </h2>
                  <div className="h-[1px] flex-1 bg-gray-50" />
                </div>

                {!isAuthenticated && (
                  <div className="rounded-2xl border border-cacao/15 bg-creme p-4 sm:p-5">
                    <p className="text-sm sm:text-base text-cacao font-bold">
                      Pas encore de compte ? Créez-le ici, sans quitter la commande.
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-cacao/80 leading-relaxed">
                      Votre panier est conservé et vous retrouverez vos commandes dans
                      « Mon compte ». Aucun paiement en ligne : vous payez à la livraison.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 md:gap-8">
                  <div className="space-y-2 sm:space-y-3">
                    <label htmlFor="checkout-firstName" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Prénom
                    </label>
                    <input
                      id="checkout-firstName"
                      name="firstName"
                      autoComplete="given-name"
                      placeholder="Ahmed"
                      required
                      onChange={handleInputChange}
                      value={formData.firstName}
                      className="w-full px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 md:py-5 bg-creme rounded-xl sm:rounded-2xl border border-gray-100 text-sm sm:text-base focus:ring-2 focus:ring-olive/30 focus:border-olive transition-all"
                    />
                  </div>
                  <div className="space-y-2 sm:space-y-3">
                    <label htmlFor="checkout-lastName" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Nom
                    </label>
                    <input
                      id="checkout-lastName"
                      name="lastName"
                      autoComplete="family-name"
                      placeholder="Ben Salem"
                      required
                      onChange={handleInputChange}
                      value={formData.lastName}
                      className="w-full px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 md:py-5 bg-creme rounded-xl sm:rounded-2xl border border-gray-100 text-sm sm:text-base focus:ring-2 focus:ring-olive/30 focus:border-olive transition-all"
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
                      autoComplete="email"
                      placeholder="ahmed@mail.tn"
                      required
                      onChange={handleInputChange}
                      value={formData.email}
                      className="w-full px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 md:py-5 bg-creme rounded-xl sm:rounded-2xl border border-gray-100 text-sm sm:text-base focus:ring-2 focus:ring-olive/30 focus:border-olive transition-all"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-2 sm:space-y-3">
                    <label htmlFor="checkout-phone" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Téléphone (le livreur vous appellera)
                    </label>
                    <input
                      id="checkout-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      placeholder="98 123 456"
                      required
                      aria-describedby="checkout-phone-hint"
                      onChange={handleInputChange}
                      value={formData.phone}
                      className={`w-full px-4 sm:px-5 md:px-6 py-3.5 sm:py-4 md:py-5 bg-creme rounded-xl sm:rounded-2xl border text-sm sm:text-base focus:ring-2 transition-all ${
                        formData.phone && !normalizeTunisianPhone(formData.phone)
                          ? 'border-red-300 focus:ring-red-200'
                          : 'border-gray-100 focus:ring-olive/30 focus:border-olive'
                      }`}
                    />
                    <p
                      id="checkout-phone-hint"
                      className={`text-xs ml-1 ${
                        formData.phone && !normalizeTunisianPhone(formData.phone)
                          ? 'text-red-600 font-bold'
                          : 'text-cacao/75'
                      }`}
                    >
                      {formData.phone && !normalizeTunisianPhone(formData.phone)
                        ? 'Numéro tunisien attendu : 8 chiffres, par exemple 98 123 456.'
                        : formData.phone && normalizeTunisianPhone(formData.phone)
                          ? `Enregistré sous ${formatTunisianPhone(formData.phone)}`
                          : 'Numéro tunisien à 8 chiffres (mobile ou fixe).'}
                    </p>
                  </div>
                </div>

                {!isAuthenticated && (
                  <div className="space-y-4 sm:space-y-6 pt-4 border-t border-gray-100">
                    <div>
                      <h3 className="font-seasons text-base sm:text-lg text-cacao">
                        Sécurisez votre suivi
                      </h3>
                      <p className="text-xs sm:text-sm text-cacao/80 mt-1">
                        Choisissez un mot de passe : il vous servira à suivre cette commande.
                        8 caractères minimum, une majuscule, un chiffre et un caractère spécial.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                      <div className="space-y-2 sm:space-y-3">
                        <label htmlFor="checkout-password" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                          Mot de passe
                        </label>
                        <input
                          id="checkout-password"
                          name="password"
                          type="password"
                          autoComplete="new-password"
                          value={formData.password}
                          onChange={handleInputChange}
                          className="w-full px-4 sm:px-5 py-3.5 sm:py-4 bg-creme rounded-xl sm:rounded-2xl border border-gray-100 text-sm focus:ring-2 focus:ring-olive/30 focus:border-olive"
                        />
                      </div>
                      <div className="space-y-2 sm:space-y-3">
                        <label htmlFor="checkout-confirmPassword" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                          Confirmation
                        </label>
                        <input
                          id="checkout-confirmPassword"
                          name="confirmPassword"
                          type="password"
                          autoComplete="new-password"
                          value={formData.confirmPassword}
                          onChange={handleInputChange}
                          className="w-full px-4 sm:px-5 py-3.5 sm:py-4 bg-creme rounded-xl sm:rounded-2xl border border-gray-100 text-sm focus:ring-2 focus:ring-olive/30 focus:border-olive"
                        />
                        {formData.confirmPassword &&
                          formData.password !== formData.confirmPassword && (
                            <p className="text-xs text-red-600 font-bold ml-1" role="alert">
                              Les mots de passe ne correspondent pas.
                            </p>
                          )}
                      </div>
                    </div>
                    <p className="text-xs text-cacao/75">
                      Vous avez déjà un compte ?{' '}
                      <button
                        type="button"
                        onClick={() => navigate('/login', { state: { from: '/paiement' } })}
                        className="underline underline-offset-2 font-bold text-olive hover:text-cacao"
                      >
                        Se connecter
                      </button>{' '}
                      — votre panier est conservé.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ETAPE 2 : LIVRAISON — le panier est côté serveur depuis l'étape 1 */}
            {currentStep === 2 && items.length === 0 && (
              <div className="rounded-2xl border border-gray-200 bg-creme p-5 sm:p-6 text-center">
                <h2 className="text-lg sm:text-xl font-seasons text-cacao mb-2">
                  Votre panier est vide
                </h2>
                <p className="text-sm text-cacao/85 mb-4">
                  Ajoutez un produit pour que nous puissions calculer les frais de livraison
                  et préparer votre commande.
                </p>
                <Link
                  to="/products"
                  className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-cacao text-white text-xs font-bold uppercase tracking-widest hover:bg-olive transition-colors"
                >
                  Voir la boutique
                </Link>
              </div>
            )}
            {currentStep === 2 && items.length > 0 && (
              <div className="space-y-6 sm:space-y-8 md:space-y-10 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="flex items-center gap-3 sm:gap-4">
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-seasons text-cacao whitespace-nowrap">
                    Livraison
                  </h2>
                  <div className="h-[1px] flex-1 bg-gray-50" />
                </div>

                <div className="space-y-4 sm:space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="checkout-address" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Adresse (rue, numéro, logement)
                    </label>
                    <div className="relative">
                      <MapPin className="absolute left-4 sm:left-5 md:left-6 top-1/2 -translate-y-1/2 text-olive/60 w-4 h-4 sm:w-5 sm:h-5" />
                      <input
                        id="checkout-address"
                        name="address"
                        autoComplete="street-address"
                        placeholder="12 rue de Marseille, appartement 3"
                        required
                        onChange={handleInputChange}
                        value={formData.address}
                        className="w-full pl-11 sm:pl-14 md:pl-16 pr-4 sm:pr-6 py-4 sm:py-5 md:py-6 bg-creme rounded-xl sm:rounded-2xl font-seasons text-sm sm:text-base md:text-lg border border-gray-100 focus:ring-2 focus:ring-olive/30 focus:border-olive"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                    <div className="space-y-2">
                      <label htmlFor="checkout-governorate" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                        Gouvernorat
                      </label>
                      <select
                        id="checkout-governorate"
                        name="governorate"
                        required
                        onChange={handleInputChange}
                        value={formData.governorate}
                        className="w-full px-4 sm:px-5 py-4 sm:py-5 bg-creme rounded-xl sm:rounded-2xl border border-gray-100 font-seasons text-sm sm:text-base md:text-lg focus:ring-2 focus:ring-olive/30 focus:border-olive"
                      >
                        <option value="">Choisir…</option>
                        {GOVERNORATES.map((governorate) => (
                          <option key={governorate} value={governorate}>
                            {governorate}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="checkout-city" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                        Ville / localité
                      </label>
                      <input
                        id="checkout-city"
                        name="city"
                        autoComplete="address-level2"
                        placeholder="Tunis"
                        required
                        onChange={handleInputChange}
                        value={formData.city}
                        className="w-full px-4 sm:px-5 py-4 sm:py-5 bg-creme rounded-xl sm:rounded-2xl border border-gray-100 font-seasons text-sm sm:text-base md:text-lg focus:ring-2 focus:ring-olive/30 focus:border-olive"
                      />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="checkout-postalCode" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                        Code postal
                      </label>
                      <input
                        id="checkout-postalCode"
                        name="postalCode"
                        autoComplete="postal-code"
                        inputMode="numeric"
                        placeholder="1001"
                        required
                        onChange={handleInputChange}
                        value={formData.postalCode}
                        className="w-full px-4 sm:px-5 py-4 sm:py-5 bg-creme rounded-xl sm:rounded-2xl border border-gray-100 font-seasons text-sm sm:text-base md:text-lg focus:ring-2 focus:ring-olive/30 focus:border-olive"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="checkout-country" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                      Pays
                    </label>
                    <input
                      id="checkout-country"
                      name="country"
                      value={formData.country}
                      readOnly
                      aria-readonly="true"
                      className="w-full px-4 sm:px-5 py-3.5 sm:py-4 bg-gray-50 rounded-xl sm:rounded-2xl border border-gray-100 text-sm text-cacao cursor-not-allowed"
                    />
                    <p className="text-xs text-cacao/75 ml-1">
                      Livraison uniquement en Tunisie pour le moment.
                    </p>
                  </div>
                </div>

                {/* P0-1 : destinataire distinct du titulaire du compte */}
                <div className="rounded-2xl border border-gray-100 p-4 sm:p-5 md:p-6 space-y-4">
                  <div>
                    <h3 className="font-seasons text-base sm:text-lg text-cacao">
                      Qui reçoit le colis ?
                    </h3>
                    <p className="text-xs sm:text-sm text-cacao/80 mt-1">
                      Le livreur appellera ce numéro avant son passage.
                    </p>
                  </div>
                  <label className="flex items-start gap-3 text-sm text-cacao">
                    <input
                      type="checkbox"
                      checked={recipient.sameAsAccount}
                      onChange={(event) =>
                        setRecipient((prev) => ({ ...prev, sameAsAccount: event.target.checked }))
                      }
                      className="mt-1 h-4 w-4 rounded border-gray-300 text-olive focus:ring-olive"
                    />
                    <span>
                      Moi-même —{' '}
                      <strong className="font-semibold">
                        {[formData.firstName, formData.lastName].filter(Boolean).join(' ') || 'nom à compléter'}
                      </strong>
                      {normalizeTunisianPhone(formData.phone) && (
                        <> · {formatTunisianPhone(formData.phone)}</>
                      )}
                    </span>
                  </label>
                  {!recipient.sameAsAccount && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label htmlFor="checkout-recipient-name" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                          Nom du destinataire
                        </label>
                        <input
                          id="checkout-recipient-name"
                          value={recipient.name}
                          onChange={(event) =>
                            setRecipient((prev) => ({ ...prev, name: event.target.value }))
                          }
                          placeholder="Prénom et nom"
                          className="w-full px-4 py-3.5 bg-creme rounded-xl border border-gray-100 text-sm focus:ring-2 focus:ring-olive/30"
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="checkout-recipient-phone" className="font-seasons text-xs sm:text-sm uppercase tracking-widest ml-1">
                          Téléphone du destinataire
                        </label>
                        <input
                          id="checkout-recipient-phone"
                          type="tel"
                          inputMode="tel"
                          value={recipient.phone}
                          onChange={(event) =>
                            setRecipient((prev) => ({ ...prev, phone: event.target.value }))
                          }
                          placeholder="98 123 456"
                          className="w-full px-4 py-3.5 bg-creme rounded-xl border border-gray-100 text-sm focus:ring-2 focus:ring-olive/30"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* P0-7 : mode de livraison réellement facturé */}
                <fieldset className="space-y-3">
                  <legend className="font-seasons text-base sm:text-lg text-cacao">
                    Mode de livraison
                  </legend>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        { id: 'standard', label: 'Standard', hint: 'Offerte dès le seuil' },
                        { id: 'express', label: 'Express', hint: 'Tarif dédié, sans seuil' },
                      ] as { id: ShippingMethod; label: string; hint: string }[]
                    ).map((option) => {
                      const isSelected = shippingMethod === option.id;
                      const price = computeShippingCostForMethod(
                        discountedSubtotal,
                        option.id,
                        shippingSettings,
                      );
                      return (
                        <label
                          key={option.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${
                            isSelected
                              ? 'border-olive bg-olive/5'
                              : 'border-gray-100 bg-creme hover:border-olive/40'
                          }`}
                        >
                          <input
                            type="radio"
                            name="shippingMethod"
                            value={option.id}
                            checked={isSelected}
                            onChange={() => setShippingMethod(option.id)}
                            className="mt-1 h-4 w-4 text-olive focus:ring-olive"
                          />
                          <span className="min-w-0">
                            <span className="block font-bold text-cacao text-sm sm:text-base">
                              {option.label}
                            </span>
                            <span className="block text-xs text-cacao/80">{option.hint}</span>
                            <span className="block mt-1 text-sm font-bold text-olive">
                              {formatDinars(price)}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {freeShippingGap != null && (
                    <p className="text-xs sm:text-sm font-bold text-olive" role="status">
                      Plus que {formatDinars(freeShippingGap)} pour la livraison offerte en standard.
                    </p>
                  )}
                </fieldset>

                {/* Info paiement */}
                <div className="p-4 sm:p-5 md:p-6 bg-olive/5 rounded-2xl sm:rounded-3xl border border-olive/10 flex items-start gap-3 sm:gap-4">
                  <CheckCircle className="text-olive shrink-0 w-5 h-5 sm:w-6 sm:h-6 mt-0.5" />
                  <div className="min-w-0">
                    <h4 className="font-bold text-cacao mb-0.5 sm:mb-1 text-sm sm:text-base">
                      Paiement à la livraison
                    </h4>
                    <p className="text-xs sm:text-sm text-cacao/85 leading-relaxed">
                      Vous réglez le montant indiqué au livreur, à la réception, en espèces.
                      Aucune donnée bancaire n’est demandée sur ce site.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ÉTAPE 3 : PAIEMENT */}
            {currentStep === 3 && (
              <div className="space-y-6 sm:space-y-8 md:space-y-10 animate-in fade-in slide-in-from-right-4 duration-700">
                <div className="flex items-center gap-3 sm:gap-4">
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-seasons text-cacao whitespace-nowrap">
                    Méthode de paiement
                  </h2>
                  <div className="h-[1px] flex-1 bg-gray-50" />
                </div>

                {/* P0-8 : n'afficher que les moyens de paiement réellement actifs.
                    Aucun paiement en ligne n'est branché (Paymee existe côté API
                    mais n'est appelé par aucun écran) : on ne le propose pas. */}
                <div className="p-5 sm:p-6 md:p-8 border-2 border-olive rounded-2xl sm:rounded-3xl bg-olive/5 flex items-start gap-4">
                  <div className="flex-1">
                    <h3 className="text-lg sm:text-xl font-bold text-olive mb-2">
                      Paiement à la livraison
                    </h3>
                    <p className="text-sm sm:text-base text-cacao leading-relaxed">
                      Vous réglez le montant à la réception du colis, en espèces, directement au livreur.
                      Aucun paiement en ligne et aucune donnée bancaire ne sont demandés.
                    </p>
                    <ul className="mt-4 space-y-2 text-sm text-cacao">
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-olive shrink-0" />
                        <span>Frais de livraison ({shippingMethod === 'express' ? 'express' : 'standard'}) déjà inclus dans le total</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-olive shrink-0" />
                        <span>Le livreur vous appelle au numéro indiqué avant son passage</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-olive shrink-0" />
                        <span>Vérifiez le colis avant de payer</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="bg-creme border border-gray-200 rounded-2xl p-4 sm:p-6">
                  <p className="text-sm sm:text-base text-cacao font-semibold">
                    Total à régler à la livraison :{' '}
                    <span className="text-lg sm:text-xl text-olive">{formatDinars(total)}</span>
                  </p>
                </div>
              </div>
            )}

            {/* ÉTAPE 4 : CONFIRMATION */}
            {currentStep === 4 && (
              <div className="space-y-6 sm:space-y-8 md:space-y-10 animate-in fade-in slide-in-from-right-4 duration-700 text-center">
                <div className="mx-auto w-16 h-16 sm:w-20 sm:h-20 bg-olive/10 rounded-full flex items-center justify-center mb-4">
                  <PackageCheck className="w-8 h-8 sm:w-10 sm:h-10 text-olive" />
                </div>

                <h2 className="text-2xl sm:text-3xl md:text-4xl font-seasons text-cacao">
                  Prêt à Confirmer ?
                </h2>

                <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-md mx-auto">
                  Montant total à payer à la livraison
                </p>

                <div className="text-4xl sm:text-5xl font-bold text-olive my-6">
                  {total.toFixed(3)} DT
                </div>

                {/* Summary */}
                <div className="bg-gray-50 rounded-2xl p-4 sm:p-6 space-y-3 text-left mb-6">
                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {items.map((item, idx: number) => (
                      <div key={idx} className="flex justify-between text-sm">
                        <span className="font-seasons text-gray-700">
                          {item.product.name} × {item.quantity}
                        </span>
                        <span className="font-bold">
                          {formatDinars(getLineUnitPrice(item) * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-gray-200 pt-3 space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>Sous-total</span>
                      <span className="font-bold">{formatDinars(subTotal)}</span>
                    </div>
                    {appliedCoupon && (
                      <div className="flex justify-between text-olive">
                        <span>Réduction ({appliedCoupon.code})</span>
                        <span className="font-bold">-{formatDinars(appliedCoupon.discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Livraison {shippingMethod === 'express' ? 'express' : 'standard'}</span>
                      <span className="font-bold">
                        {shippingCost === 0 ? 'Offerte' : formatDinars(shippingCost)}
                      </span>
                    </div>
                  </div>
                  <div className="border-t border-gray-200 pt-3 space-y-1 text-sm text-cacao">
                    <p>
                      <span className="font-bold">Destinataire :</span>{' '}
                      {recipient.sameAsAccount
                        ? [formData.firstName, formData.lastName].filter(Boolean).join(' ')
                        : recipient.name}
                    </p>
                    {normalizeTunisianPhone(
                      recipient.sameAsAccount ? formData.phone : recipient.phone,
                    ) && (
                      <p>
                        <span className="font-bold">Téléphone :</span>{' '}
                        {formatTunisianPhone(
                          recipient.sameAsAccount ? formData.phone : recipient.phone,
                        )}
                      </p>
                    )}
                    <p>
                      <span className="font-bold">Livraison :</span>{' '}
                      {[formData.address, formData.city, formData.governorate, formData.postalCode]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>
                </div>

                <div className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  En confirmant, vous acceptez les{' '}
                  <a href="/conditions-generales-de-vente" className="text-olive font-semibold underline underline-offset-2">
                    conditions générales de vente
                  </a>{' '}
                  de ROOT history.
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

              {currentStep === 2 && !canGoToPayment() && (
                <p className="text-xs text-cacao/80 sm:order-first" role="status">
                  Rue, ville, gouvernorat et code postal sont nécessaires pour continuer.
                </p>
              )}

              {currentStep < 4 ? (
                <button
                  type="button"
                  disabled={
                    (currentStep === 1 && !canGoNext()) ||
                    (currentStep === 2 && !canGoToPayment())
                  }
                  onClick={handleNext}
                  aria-disabled={
                    (currentStep === 1 && !canGoNext()) ||
                    (currentStep === 2 && !canGoToPayment())
                  }
                  className="w-full sm:w-auto bg-cacao text-white px-8 sm:px-10 md:px-12 py-4 sm:py-5 md:py-6 rounded-xl sm:rounded-2xl font-black uppercase font-seasons text-sm sm:text-base md:text-lg tracking-wider sm:tracking-widest disabled:opacity-30 hover:bg-olive transition-all flex items-center justify-center gap-2 sm:gap-3"
                >
                  {isRegistering ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Création du compte…
                    </>
                  ) : currentStep === 1 && !isAuthenticated ? (
                    <>
                      Créer mon compte et continuer
                      <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </>
                  ) : (
                    <>
                      Suivant
                      <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isCreatingOrder}
                  onClick={handleSubmitOrder}
                  className="w-full sm:w-auto bg-olive text-white px-6 sm:px-10 md:px-14 py-4 sm:py-5 md:py-6 rounded-xl sm:rounded-2xl font-black uppercase text-xs sm:text-sm tracking-wider sm:tracking-widest hover:bg-cacao shadow-2xl flex items-center justify-center gap-2 sm:gap-3 transition-all active:scale-95 disabled:opacity-40"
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
                      <ProductImage
                        image={product.images?.[0]}
                        width={96}
                        sizes="48px"
                        className="w-10 h-10 sm:w-11 sm:h-11 md:w-12 md:h-12 rounded-lg sm:rounded-xl object-cover border border-gray-50 shrink-0"
                        alt={product.name}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-seasons text-sm sm:text-base md:text-lg text-cacao truncate">
                          {product.name}
                        </p>
                        <p className="text-[10px] sm:text-xs text-olive font-bold">
                          {item.quantity} × {formatDinars(getLineUnitPrice(item))}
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
                    className="flex-1 px-4 py-2 bg-gray-50 rounded-xl border-none text-sm font-bold uppercase focus:ring-2 focus:ring-olive/20"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={isValidatingCoupon || !promoCode}
                    className="px-4 py-2 bg-cacao text-white rounded-xl text-sm font-bold disabled:opacity-50"
                  >
                    {isValidatingCoupon ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Appliquer'}
                  </button>
                </div>
                {appliedCoupon && (
                  <div className="flex justify-between items-center text-sm mb-2 text-olive">
                    <span className="font-bold">Réduction ({appliedCoupon.code})</span>
                    <span className="font-bold">- {appliedCoupon.discount.toFixed(3)} DT</span>
                  </div>
                )}
                
                <div className="flex justify-between items-center text-xs sm:text-sm">
                  <span className="font-seasons">Sous-total</span>
                  <span className="font-bold">{formatDinars(subTotal)}</span>
                </div>
                <div className="flex justify-between items-center text-xs sm:text-sm mt-2">
                  <span className="font-seasons">
                    Livraison {shippingMethod === 'express' ? 'express' : 'standard'}
                  </span>
                  {shippingCost === 0 ? (
                    <span className="text-olive font-bold uppercase text-[9px] sm:text-[10px] tracking-wider bg-olive/5 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full">
                      Offerte
                    </span>
                  ) : (
                    <span className="font-bold">{formatDinars(shippingCost)}</span>
                  )}
                </div>
                {freeShippingGap != null && (
                  <p className="mt-2 text-xs font-bold text-olive" role="status">
                    Plus que {formatDinars(freeShippingGap)} pour la livraison offerte (standard).
                  </p>
                )}
                <div className="flex justify-between items-end pt-3 mt-3 border-t border-gray-100">
                  <span className="text-xs sm:text-sm md:text-base font-seasons uppercase tracking-wider sm:tracking-widest text-cacao">
                    Total à payer
                  </span>
                  <span className="text-xl sm:text-2xl font-seasons text-cacao">
                    {formatDinars(total)}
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
