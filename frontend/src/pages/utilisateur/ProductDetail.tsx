// frontend/src/pages/ProductDetail.tsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Star, ShoppingCart, Truck,
  Shield, Award, Loader2, Minus, Plus, AlertCircle,
} from 'lucide-react';
import {
  useGetProductDetailsQuery,
  useGetProducerOfProductQuery,
  useUpdateCartMutation,
  useCreateProductReviewMutation,
  useGetReviewEligibilityQuery,
} from '../../state/apiService';
import { Helmet } from 'react-helmet-async';
import { getSiteUrl } from '../../config/company';
import { useSelector } from 'react-redux';
import { selectUser } from '../../state/slices/userSlice';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { messageFromApiError } from '../../utils/apiError';
import { addGuestCartLine } from '../../utils/guestCart';
import { ShippingNoticeInline } from '../../components/ShippingNotice';
import { pricePerReference } from '../../utils/pricePerUnit';
import ProductImage from '../../components/ProductImage';

/** États de commande, dits au client sans promesse de délai. */
const REVIEW_ORDER_STATUS: Record<string, string> = {
  pending: 'en attente de confirmation',
  confirmed: 'confirmée, pas encore expédiée',
  shipped: 'expédiée, pas encore livrée',
  cancelled: 'annulée',
};

const ProductDetail: React.FC = () => {
  const { id: rawId } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [selectedVariationIndex, setSelectedVariationIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);

  /**
   * P1-22 : `useParams` est déjà décodé par react-router, mais une URL copiée à
   * la main peut conserver des `%C3%A9`. On interroge la forme décodée (repli
   * sur la forme brute), et le même identifiant sert à construire l'URL
   * canonique sur le slug une fois le produit chargé.
   */
  const id = (() => {
    if (!rawId) return '';
    try {
      return decodeURIComponent(rawId);
    } catch {
      return rawId;
    }
  })();

  // Rattachement produit → producteur, lu depuis la base (pas de registre local).
  // La requête part d'abord sur le paramètre d'URL, puis sur l'identifiant
  // réel dès que la fiche est chargée (l'URL peut porter un slug).
  const [productId, setProductId] = useState('');
  const { data: producer } = useGetProducerOfProductQuery(productId || id, {
    skip: !(productId || id),
  });

  const [updateCart, { isLoading: isAdding }] = useUpdateCartMutation();
  const [createReview, { isLoading: isSubmittingReview }] = useCreateProductReviewMutation();
  const { isAuthenticated } = useSelector(selectUser);
  // P0-4 : le formulaire n'est proposé que si le serveur confirme un achat livré.
  const { data: eligibility } = useGetReviewEligibilityQuery(productId || id, {
    skip: !(productId || id) || !isAuthenticated,
  });
  const [reviewSent, setReviewSent] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const { data: product, isLoading, isError } = useGetProductDetailsQuery(id || '', {
    skip: !id,
  });


  // L'URL peut porter un slug : les appels qui exigent un identifiant
  // (producteur, éligibilité à un avis) utilisent l'identifiant réel.
  useEffect(() => {
    if (product?._id && product._id !== productId) setProductId(product._id);
  }, [product?._id, productId]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.error('Veuillez vous connecter pour laisser un avis');
      return;
    }
    if (!rating || !comment.trim()) {
      toast.error('Veuillez remplir tous les champs');
      return;
    }
    if (comment.trim().length < 10) {
      toast.error('Votre commentaire doit contenir au moins 10 caractères.');
      return;
    }
    try {
      const result = await createReview({ id: product?._id || id!, rating, comment }).unwrap();
      // Le serveur répond 202 : l'avis est enregistré, PAS publié.
      toast.success(
        result?.message ??
          'Merci, votre avis a bien été enregistré. Il sera publié après vérification.',
      );
      setRating(5);
      setComment('');
      setReviewSent(true);
    } catch (err) {
      toast.error(
        messageFromApiError(err, 'Votre avis n’a pas pu être enregistré. Réessayez.'),
      );
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  const currentVariation = product?.variations && product.variations.length > 0
    ? product.variations[selectedVariationIndex]
    : null;

  const isInStock = currentVariation ? currentVariation.countInStock > 0 : (product ? product.countInStock || 0 : 0) > 0;
  const currentPrice = currentVariation ? currentVariation.price : (product?.price || 0);
  const currentOriginalPrice = currentVariation ? currentVariation.originalPrice : product?.originalPrice;
  const currentWeight = currentVariation ? currentVariation.weight : product?.weight;

  /**
   * P1-6 (audit) : prix au kilo / au litre quand le format le permet.
   * On ne calcule que sur un format lisible (`500 g`, `1 kg`, `75 cl`, `1 L`) :
   * sans unité reconnue, aucun prix au kilo n'est affiché plutôt que d'en
   * inventer un. Le calcul reprend le prix réellement facturé (variante incluse).
   */
  const pricePerUnit = pricePerReference(currentPrice, currentWeight);

  const productDesc = product?.description || "Découvrez ce produit de terroir tunisien exceptionnel sur ROOT history.";
  // P1-22 : URL canonique construite sur le slug renseigné en base (repli sur
  // l'identifiant demandé tant que la fiche n'a pas de slug).
  const canonicalKey = product?.slug?.trim() || id;
  const productUrl = `${getSiteUrl()}/product/${canonicalKey}`;

  // Structured Data (JSON-LD)
  const jsonLd = {
    "@context": "https://schema.org/",
    "@type": "Product",
    "name": product?.name,
    "image": product?.images,
    "description": productDesc,
    "brand": {
      "@type": "Brand",
      "name": "ROOT history"
    },
    "offers": {
      "@type": "Offer",
      "url": productUrl,
      "priceCurrency": "TND",
      "price": currentPrice,
      "availability": isInStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock"
    }
  };

  const handleAddToCart = async () => {
    if (!product) return;
    // P0-3 : panier possible sans compte ; la sélection rejoint le compte à la
    // commande. Plus d'`alert()` bloquant ni de renvoi forcé vers /login.
    if (!isAuthenticated) {
      addGuestCartLine({
        productId: product._id,
        variationId: currentVariation?._id,
        quantity,
      });
      toast.success('Ajouté à votre panier');
      navigate('/panier');
      return;
    }
    try {
      await updateCart({
        productId: product._id,
        variationId: currentVariation?._id,
        quantity,
      }).unwrap();
      navigate('/panier');
    } catch (err) {
      toast.error(messageFromApiError(err, 'Le produit n’a pas pu être ajouté au panier.'));
    }
  };

  // ── Loading ──
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FDFCF9] flex flex-col items-center justify-center px-4">
        <Loader2 className="h-8 w-8 sm:h-10 sm:w-10 animate-spin text-[#357A32] mb-3 sm:mb-4" />
        <p
          className="
            text-[9px] sm:text-xs
            font-seasons uppercase tracking-widest text-gray-500
          "
        >
          Préparation de la fiche...
        </p>
      </div>
    );
  }

  // ── Error ──
  if (isError || !product) {
    return (
      <div className="min-h-screen bg-[#FDFCF9] flex items-center justify-center px-4">
        <div
          className="
            bg-white p-6 sm:p-8 md:p-10
            rounded-2xl sm:rounded-[2rem]
            shadow-sm text-center
            max-w-sm sm:max-w-md
            border border-gray-100
          "
        >
          <AlertCircle className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 text-red-400 mx-auto mb-3 sm:mb-4" />
          <h2
            className="
              font-seasons text-[#4B2E05]
              text-lg sm:text-xl md:text-2xl
              mb-3 sm:mb-4
            "
          >
            Produit introuvable
          </h2>
          <button
            onClick={() => navigate('/products')}
            className="
              bg-[#4B2E05] text-white
              px-6 py-2.5 sm:px-8 sm:py-3
              rounded-lg sm:rounded-xl
              hover:bg-[#357A32] transition-all
              font-seasons
              text-[9px] sm:text-[10px]
              uppercase tracking-widest
            "
          >
            Retour à la boutique
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F2EA]">
      {product && (
        <Helmet>
          <title>{`${product.name} | ROOT history`}</title>
          <meta name="description" content={product.description?.substring(0, 160)} />
          <meta property="og:title" content={`${product.name} | ROOT history`} />
          <meta property="og:description" content={product.description?.substring(0, 160)} />
          <meta property="og:image" content={product.images?.[0]} />
          <meta property="og:type" content="product" />
          <link rel="canonical" href={productUrl} />
          <meta property="product:price:amount" content={product.price?.toString()} />
          <meta property="product:price:currency" content="TND" />
          <script type="application/ld+json">
            {JSON.stringify(jsonLd)}
          </script>
        </Helmet>
      )}
      <div
        className="
          max-w-7xl mx-auto
          px-3 sm:px-4 md:px-6 lg:px-8
          py-3 sm:py-6 md:py-8
        "
      >
        {/* ── Bouton Retour ── */}
        <button
          onClick={() => navigate(-1)}
          className="
            group flex items-center
            text-[#4B2E05] hover:text-[#357A32]
            mb-4 sm:mb-8 md:mb-12
            font-seasons
            text-[10px] sm:text-xs md:text-sm
            uppercase tracking-widest
            transition-colors
          "
        >
          <ArrowLeft
            className="
              h-3.5 w-3.5 sm:h-4 sm:w-4
              mr-1.5 sm:mr-2
              group-hover:-translate-x-1 transition-transform
            "
          />
          Retour
        </button>

        {/* ── Layout principal ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 lg:gap-16 items-start">

          {/* ═══════════════════
              SECTION IMAGES
          ═══════════════════ */}
          <div className="space-y-3 sm:space-y-4">
            {/* Image principale */}
            <div
              className="
                bg-white overflow-hidden border border-gray-100
                rounded-2xl sm:rounded-3xl md:rounded-[2.5rem]
                shadow-sm
                aspect-square relative
              "
            >
              <ProductImage
                image={product.images?.[selectedImageIndex]}
                alt={product.name}
                width={960}
                sizes="(min-width: 768px) 50vw, 100vw"
                className="
                  w-full h-full object-cover
                  transition-transform duration-700
                  sm:hover:scale-105
                "
              />

              {/* Badge Promo */}
              {currentOriginalPrice &&
                currentOriginalPrice > currentPrice && (
                  <div
                    className="
                      absolute top-3 left-3 sm:top-4 sm:left-4
                      bg-[#4B2E05] text-white
                      px-2 py-0.5 sm:px-3 sm:py-1
                      rounded-md sm:rounded-lg
                      text-[8px] sm:text-[10px]
                      font-seasons font-bold
                    "
                  >
                    -{Math.round(
                      ((currentOriginalPrice - currentPrice) /
                        currentOriginalPrice) *
                        100
                    )}
                    %
                  </div>
                )}
            </div>

            {/* Thumbnails */}
            {product.images.length > 1 && (
              <div
                className="
                  flex gap-2 sm:gap-3
                  overflow-x-auto pb-2
                  scrollbar-hide snap-x snap-mandatory
                  sm:grid sm:grid-cols-4 sm:gap-3 md:gap-4
                  sm:overflow-visible sm:pb-0
                "
              >
                {product.images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImageIndex(index)}
                    className={`
                      flex-shrink-0 snap-start
                      w-16 h-16 sm:w-auto sm:h-auto
                      rounded-lg sm:rounded-xl
                      overflow-hidden aspect-square
                      border-2 transition-all
                      ${selectedImageIndex === index
                        ? 'border-[#357A32] shadow-md scale-105'
                        : 'border-transparent opacity-50 hover:opacity-80'
                      }
                    `}
                  >
                    <ProductImage
                      image={image}
                      alt=""
                      width={320}
                      sizes="160px"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ═══════════════════
              SECTION INFOS
          ═══════════════════ */}
          <div className="flex flex-col">

            {/* Badge stock */}
            <div
              className="
                inline-flex items-center gap-1.5 sm:gap-2
                px-2 py-0.5 sm:px-2.5 sm:py-1
                bg-[#357A32]/10 text-[#357A32]
                rounded-full
                text-[7px] sm:text-[8px] md:text-[9px]
                font-black uppercase tracking-widest
                w-fit mb-3 sm:mb-4
              "
            >
              <div
                className={`
                  w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full
                  ${isInStock ? 'bg-[#357A32] animate-pulse' : 'bg-red-500'}
                `}
              />
              {isInStock ? 'En Stock' : 'Épuisé'}
            </div>

            {/* Nom du produit */}
            <h1
              className="
                font-seasons text-[#4B2E05]
                text-xl sm:text-3xl md:text-4xl lg:text-5xl
                mb-2 sm:mb-3
                leading-tight
              "
            >
              {product.name}
            </h1>

            {/* Notes + Avis — P0-5 : aucune étoile quand il n'y a aucun avis.
                Une étoile jaune à 0/5 se lit « mal noté », ce qui est faux. */}
            {Number(product.reviewCount) > 0 ? (
              <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
                <div
                  className="flex items-center text-[#A34A06]"
                  role="img"
                  aria-label={`Note moyenne ${Number(product.rating).toFixed(1)} sur 5, ${product.reviewCount} avis vérifiés`}
                >
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      aria-hidden="true"
                      className={`
                        h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4
                        ${i < Math.round(Number(product.rating)) ? 'fill-current' : 'text-gray-300'}
                      `}
                    />
                  ))}
                </div>
                <span className="font-seasons text-[#4B2E05]/85 text-[10px] sm:text-xs tracking-wider">
                  {Number(product.rating).toFixed(1)}/5 · {product.reviewCount}{' '}
                  {product.reviewCount > 1 ? 'avis vérifiés' : 'avis vérifié'}
                </span>
              </div>
            ) : (
              <p className="mb-4 sm:mb-6 text-[11px] sm:text-xs text-[#4B2E05]/80 leading-relaxed">
                Pas encore d’avis sur ce produit. Les avis sont publiés après une commande
                livrée et une vérification par l’équipe — nous n’affichons aucune note inventée.
              </p>
            )}

            {/* Prix */}
            <div className="flex items-baseline gap-2 sm:gap-3 mb-4 sm:mb-6">
              <span
                className="
                  font-seasons text-[#4B2E05]
                  text-2xl sm:text-3xl md:text-4xl
                  font-bold
                "
              >
                {currentPrice.toFixed(3)}
                <span className="text-base sm:text-lg md:text-xl ml-1">
                  DT
                </span>
              </span>
              {/* P1-7 : prix de référence calculé depuis le poids réel, jamais
                  estimé. Le libellé dit sur quoi il porte (kg ou litre). */}
              {pricePerUnit && (
                <span className="block mt-1 text-xs sm:text-sm text-[#4B2E05]/80 font-seasons">
                  Soit {pricePerUnit.value.toFixed(3)} DT/{pricePerUnit.label}
                  <span className="text-[#4B2E05]/70"> pour {currentWeight}</span>
                </span>
              )}
              {currentOriginalPrice &&
                currentOriginalPrice > currentPrice && (
                  <span
                    className="
                      font-seasons text-gray-500 line-through
                      text-sm sm:text-base md:text-lg
                    "
                  >
                    {currentOriginalPrice.toFixed(3)}
                  </span>
                )}
              {/* P0-6 : frais et seuil visibles dès la fiche produit */}
              <ShippingNoticeInline className="mt-3" />
            </div>

            {/* Sélecteur de Variations */}
            {product.variations && product.variations.length > 1 && (
              <div className="mb-6 sm:mb-8">
                <span className="block font-seasons uppercase tracking-widest text-gray-500 text-[9px] sm:text-[10px] md:text-xs mb-3">
                  Choisir le format
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.variations.map((v, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedVariationIndex(idx)}
                      className={`
                        px-4 py-2 rounded-xl font-seasons text-xs sm:text-sm border transition-all
                        ${selectedVariationIndex === idx
                          ? 'bg-[#4B2E05] text-white border-[#4B2E05] shadow-md'
                          : 'bg-white text-gray-600 border-gray-100 hover:border-gray-300'
                        }
                      `}
                    >
                      {v.weight}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Description */}
            <p
              className="
                font-seasons leading-relaxed
                text-sm sm:text-base md:text-lg
                text-gray-600
                mb-6 sm:mb-8
              "
            >
              {product.description}
            </p>

            {/* ── Spécifications ── */}
            <div
              className="
                grid grid-cols-2 gap-3 sm:gap-4
                p-4 sm:p-5
                bg-white rounded-xl sm:rounded-2xl
                border border-gray-100 shadow-sm
                mb-6 sm:mb-8
              "
            >
              <div>
                <span
                  className="
                    block font-seasons uppercase tracking-widest
                    text-gray-500
                    text-[9px] sm:text-[10px] md:text-xs
                    mb-0.5 sm:mb-1
                  "
                >
                  Poids net
                </span>
                <span
                  className="
                    text-[#4B2E05] font-seasons font-medium
                    text-xs sm:text-sm md:text-base
                  "
                >
                  {currentWeight}
                </span>
              </div>
              <div>
                <span
                  className="
                    block font-seasons uppercase tracking-widest
                    text-gray-500
                    text-[9px] sm:text-[10px] md:text-xs
                    mb-0.5 sm:mb-1
                  "
                >
                  Origine
                </span>
                <span
                  className="
                    text-[#4B2E05] font-seasons font-medium
                    text-xs sm:text-sm md:text-base
                  "
                >
                  {product.origin}
                </span>
                {producer ? (
                  <Link
                    to={`/producteurs/${producer.slug}`}
                    className="block mt-1.5 text-[#357A32] hover:text-[#4B2E05] font-seasons font-medium text-xs sm:text-sm underline underline-offset-4 transition-colors"
                  >
                    Produit par {producer.name} · {producer.locality}
                  </Link>
                ) : null}
              </div>

              {/* P1-7 : les anciennes formules étaient affichées sous le titre
                  « Bienfaits », ce qui laissait entendre des effets sur la
                  santé. Elles deviennent de simples caractéristiques
                  (« À savoir »), sans promesse, et l'avertissement ci-dessous
                  est explicite. Les allergènes, la conservation et la DDM ne
                  s'affichent QUE s'ils sont renseignés par le producteur. */}
              <div className="col-span-2 pt-3 border-t border-gray-50">
                <span
                  className="
                    block font-seasons uppercase tracking-widest
                    text-gray-500
                    text-[9px] sm:text-[10px] md:text-xs
                    mb-1.5 sm:mb-2
                  "
                >
                  À savoir
                </span>
                {product.benefits.length > 0 ? (
                  <>
                    <div className="flex flex-wrap gap-1 sm:gap-1.5">
                      {product.benefits.map((benefit, index) => (
                        <span
                          key={index}
                          className="
                            font-seasons
                            text-[#4B2E05] bg-[#4B2E05]/5
                            px-1.5 py-0.5 sm:px-2 sm:py-1
                            rounded sm:rounded-md
                            text-[10px] sm:text-xs md:text-sm
                          "
                        >
                          {benefit}
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 text-[10px] text-[#4B2E05]/70 leading-relaxed">
                      Caractéristiques du produit. Ces mentions ne constituent pas
                      un avis médical ni une allégation de santé.
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-gray-600">
                    Aucune caractéristique particulière n’est déclarée pour ce produit.
                  </p>
                )}
              </div>

              {[
                { label: 'Allergènes', value: product.allergens },
                { label: 'Conservation', value: product.storage },
                { label: 'À consommer de préférence avant', value: product.bestBefore },
              ]
                .filter((row) => Boolean(row.value && String(row.value).trim()))
                .map((row) => (
                  <div key={row.label} className="col-span-2 pt-3 border-t border-gray-50">
                    <span className="block font-seasons uppercase tracking-widest text-gray-500 text-[9px] sm:text-[10px] md:text-xs mb-1">
                      {row.label}
                    </span>
                    <span className="text-[#4B2E05] font-seasons text-xs sm:text-sm">
                      {row.value}
                    </span>
                  </div>
                ))}
            </div>

            {/* ── Actions (Desktop) ── */}
            <div className="hidden sm:block space-y-4">
              <div className="flex items-center gap-3">
                {/* Quantité */}
                <div
                  className="
                    flex items-center
                    bg-white border border-gray-200
                    rounded-lg sm:rounded-xl
                    p-0.5 sm:p-1
                    shadow-sm
                  "
                >
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="
                      p-1.5 sm:p-2
                      text-[#4B2E05]
                      hover:bg-gray-50 rounded-md
                      transition-colors
                    "
                  >
                    <Minus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                  <span
                    className="
                      w-8 sm:w-10
                      text-center font-bold
                      text-sm sm:text-base
                    "
                  >
                    {quantity}
                  </span>
                  <button
                    onClick={() =>
                      setQuantity(
                        Math.min(currentVariation ? currentVariation.countInStock : (product.countInStock || 0), quantity + 1)
                      )
                    }
                    className="
                      p-1.5 sm:p-2
                      text-[#4B2E05]
                      hover:bg-gray-50 rounded-md
                      transition-colors
                    "
                  >
                    <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                </div>

                {/* Ajouter au panier */}
                <button
                  onClick={handleAddToCart}
                  disabled={!isInStock || isAdding}
                  className={`
                    flex-1 flex items-center justify-center gap-2
                    h-11 sm:h-[52px]
                    rounded-lg sm:rounded-xl
                    font-seasons font-bold
                    text-xs sm:text-sm md:text-base
                    tracking-wider
                    transition-all shadow-lg
                    ${isInStock
                      ? 'bg-[#4B2E05] text-white hover:bg-[#357A32] active:scale-[0.98]'
                      : 'bg-gray-100 text-gray-500 cursor-not-allowed'
                    }
                  `}
                >
                  {isAdding ? (
                    <Loader2 className="animate-spin h-4 w-4" />
                  ) : (
                    <ShoppingCart className="h-4 w-4" />
                  )}
                  {isInStock ? 'Ajouter au panier' : 'Épuisé'}
                </button>

                {/* Favori 
                <button
                  className="
                    h-11 sm:h-[52px] px-3 sm:px-4
                    border border-gray-200
                    rounded-lg sm:rounded-xl
                    text-gray-500
                    hover:text-red-400 hover:border-red-200
                    active:bg-gray-50
                    transition-all
                  "
                >
                  <Heart className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>*/}
              </div>
            </div>

            {/* ── Réassurance ── */}
            <div
              className="
                mt-6 sm:mt-8 md:mt-10
                grid grid-cols-3 gap-2 sm:gap-3
                border-t border-gray-100
                pt-6 sm:pt-8
              "
            >
              {[
                // P0-6 : aucun délai n'est réglable en base, donc aucun délai
                // n'est affiché. « Produit Pur » était une promesse sans preuve.
                { icon: <Truck />, text: 'Livraison en Tunisie' },
                { icon: <Shield />, text: 'Paiement à la livraison' },
                { icon: <Award />, text: 'Origine indiquée' },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="flex flex-col items-center text-center"
                >
                  <div
                    className="
                      w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10
                      bg-white rounded-lg sm:rounded-xl
                      flex items-center justify-center
                      shadow-sm border border-gray-50
                      mb-1.5 sm:mb-2
                    "
                  >
                    <span className="text-[#357A32]">
                      {React.cloneElement(
                        item.icon as React.ReactElement,
                        {
                          className:
                            'h-3.5 w-3.5 sm:h-4 sm:w-4 md:h-[18px] md:w-[18px]',
                        }
                      )}
                    </span>
                  </div>
                  <span
                    className="
                      font-seasons text-[#4B2E05]
                      text-[9px] sm:text-xs md:text-sm
                      leading-tight
                    "
                  >
                    {item.text}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════
          SECTION AVIS CLIENTS
      ═══════════════════════════════════════ */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 pb-16 sm:pb-24 pt-4 sm:pt-8 border-t border-[#4B2E05]/10 mt-8">
        <h2 className="font-seasons text-2xl sm:text-3xl text-[#4B2E05] mb-6">Avis Clients</h2>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Formulaire d'ajout */}
          <div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-fit">
            <h3 className="font-seasons text-lg mb-2 text-[#4B2E05]">Votre avis</h3>
            <p className="text-[11px] text-[#4B2E05]/80 leading-relaxed mb-4">
              Seuls les clients dont la commande contenant ce produit a été livrée peuvent
              noter. Chaque avis est relu avant publication : un avis par produit et par client.
            </p>
            {!isAuthenticated ? (
              <div className="text-sm text-gray-600 bg-gray-50 p-4 rounded-xl text-center">
                Veuillez vous <button onClick={() => navigate('/login')} className="text-[#357A32] font-bold underline">connecter</button> pour laisser un avis.
              </div>
            ) : reviewSent || eligibility?.alreadyReviewed ? (
              <div className="text-sm text-[#357A32] bg-[#357A32]/10 p-4 rounded-xl text-center leading-relaxed">
                {reviewSent
                  ? 'Merci ! Votre avis est enregistré et sera publié après vérification.'
                  : 'Vous avez déjà déposé un avis sur ce produit.'}
              </div>
            ) : eligibility && !eligibility.canReview ? (
              <div className="text-sm text-[#4B2E05] bg-[#4B2E05]/5 p-4 rounded-xl text-center leading-relaxed">
                {eligibility.pendingOrderStatus
                  ? `Votre commande contenant ce produit est en cours (${REVIEW_ORDER_STATUS[eligibility.pendingOrderStatus] ?? 'en traitement'}). Le formulaire s’ouvrira une fois la commande livrée.`
                  : 'Aucune commande livrée contenant ce produit n’est rattachée à votre compte. Les avis sont donc réservés aux clients qui ont reçu le produit.'}
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Note globale</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="focus:outline-none"
                      >
                        <Star
                          aria-hidden="true"
                          className={`w-6 h-6 ${rating >= star ? 'fill-current text-[#A34A06]' : 'text-gray-300'}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Votre commentaire</label>
                  <textarea
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    rows={4}
                    className="w-full border border-gray-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-[#357A32] focus:border-transparent outline-none"
                    placeholder="Qu'avez-vous pensé de ce produit ?"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="w-full bg-[#4B2E05] text-white py-3 rounded-xl font-bold text-sm hover:bg-[#357A32] transition-colors flex justify-center items-center"
                >
                  {isSubmittingReview ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Envoyer mon avis'}
                </button>
                <p className="text-[10px] text-[#4B2E05]/70 text-center leading-relaxed">
                  Votre avis ne s’affiche pas immédiatement : il est vérifié par l’équipe.
                </p>
              </form>
            )}
          </div>

          {/* Liste des avis */}
          <div className="lg:col-span-2 space-y-4">
            {product.reviews && product.reviews.length > 0 ? (
              product.reviews.map((review, idx: number) => (
                <div key={idx} className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-100">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <span className="font-bold text-[#4B2E05] block">{review.name}</span>
                      <span className="text-xs text-[#4B2E05]/70">
                        {review.createdAt
                          ? `Achat vérifié · ${new Date(review.createdAt).toLocaleDateString('fr-FR')}`
                          : 'Achat vérifié'}
                      </span>
                    </div>
                    <div
                      className="flex text-[#A34A06]"
                      role="img"
                      aria-label={`${review.rating} sur 5`}
                    >
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          aria-hidden="true"
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${i < review.rating ? 'fill-current' : 'text-gray-300'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 leading-relaxed">{review.comment}</p>
                </div>
              ))
            ) : (
              <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-gray-200">
                <p className="text-[#4B2E05]/80 font-seasons leading-relaxed">
                  Aucun avis publié pour le moment.
                  <span className="block mt-1 text-xs not-italic">
                    Nous n’affichons que des avis de clients dont la commande a été livrée.
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════
          BARRE D'ACTION STICKY — MOBILE UNIQUEMENT
      ═══════════════════════════════════════ */}
      <div
        className="
          fixed bottom-0 left-0 right-0 z-50
          sm:hidden
          bg-white/95 backdrop-blur-md
          border-t border-gray-200
          px-3 py-3
          safe-area-bottom
        "
      >
        <div className="flex items-center gap-2">
          {/* Quantité compacte */}
          <div
            className="
              flex items-center
              bg-gray-50 border border-gray-200
              rounded-lg
              h-10
            "
          >
            <button
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              className="px-2 h-full text-[#4B2E05]"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-6 text-center font-bold text-xs">
              {quantity}
            </span>
            <button
              onClick={() =>
                setQuantity(
                  Math.min(currentVariation ? currentVariation.countInStock : (product.countInStock || 0), quantity + 1)
                )
              }
              className="px-2 h-full text-[#4B2E05]"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          {/* Bouton principal */}
          <button
            onClick={handleAddToCart}
            disabled={!isInStock || isAdding}
            className={`
              flex-1 flex items-center justify-center gap-1.5
              h-10 rounded-lg
              font-seasons font-bold
              text-[11px] tracking-wider
              transition-all
              ${isInStock
                ? 'bg-[#4B2E05] text-white active:scale-[0.97]'
                : 'bg-gray-100 text-gray-500 cursor-not-allowed'
              }
            `}
          >
            {isAdding ? (
              <Loader2 className="animate-spin h-3.5 w-3.5" />
            ) : (
              <ShoppingCart className="h-3.5 w-3.5" />
            )}
            {isInStock
              ? `Ajouter · ${(currentPrice * quantity).toFixed(3)} DT`
              : 'Épuisé'}
          </button>

          {/* Favori 
          <button
            className="
              h-10 w-10
              flex items-center justify-center
              border border-gray-200
              rounded-lg
              text-gray-500
              active:text-red-400
            "
          >
            <Heart className="h-4 w-4" />
          </button>*/}
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
