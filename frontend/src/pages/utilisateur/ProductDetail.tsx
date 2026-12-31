import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Helmet } from 'react-helmet-async';
import { AlertCircle, ArrowLeft, ImageOff, Loader2, Minus, Plus, ShoppingCart, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import { getCanonicalUrl, publicContentRobots } from '../../utils/canonical';
import {
  useCreateProductReviewMutation,
  useGetProducerOfProductQuery,
  useGetProductDetailsQuery,
  useUpdateCartMutation,
} from '../../state/apiService';
import { selectUser } from '../../state/slices/userSlice';
import { isAvailableProductImage } from '../../components/ProductImage';
import { readStockCount } from '../../utils/stock';
import { getVariationPrice, hasValidProductVariations, readMoneyAmount } from '../../utils/pricing';

/** Les données anciennes peuvent contenir null ou des nombres au format texte. */
const numberOrNull = (value: unknown): number | null => {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

const ProductDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector(selectUser);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [selectedVariationIndex, setSelectedVariationIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  // currentData évite d'afficher la fiche précédente pendant un changement d'URL.
  const {
    currentData: product,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useGetProductDetailsQuery(id || '', { skip: !id });
  const { currentData: producer } = useGetProducerOfProductQuery(id || '', { skip: !id });
  const [updateCart, { isLoading: isAdding }] = useUpdateCartMutation();
  const [createReview, { isLoading: isSubmittingReview }] = useCreateProductReviewMutation();

  useEffect(() => {
    setSelectedImageIndex(0);
    setFailedImage(null);
    setSelectedVariationIndex(0);
    setQuantity(1);
    setRating(5);
    setComment('');
    window.scrollTo(0, 0);
  }, [id]);

  const images = Array.isArray(product?.images) ? product.images.filter(isAvailableProductImage) : [];
  const benefits = Array.isArray(product?.benefits) ? product.benefits.filter(Boolean) : [];
  const ingredients = Array.isArray(product?.ingredients) ? product.ingredients.filter(Boolean) : [];
  const variationsMalformed = !hasValidProductVariations(product?.variations);
  const variations = Array.isArray(product?.variations) && !variationsMalformed ? product.variations : [];
  const reviews = Array.isArray(product?.reviews) ? product.reviews.filter(Boolean) : [];
  const currentVariation = variations[selectedVariationIndex] || variations[0];
  const currentImage = images[selectedImageIndex] || images[0];
  const stockValue = variationsMalformed ? null : readStockCount(currentVariation ? currentVariation.countInStock : product?.countInStock);
  // Un stock inconnu bloque l'achat par prudence, sans annoncer une rupture.
  const availableStock = Math.min(stockValue ?? 0, 1000); // Limite de quantité acceptée par l’API.
  const stockKnown = stockValue !== null;
  const isInStock = availableStock > 0;
  const currentPrice = variationsMalformed ? null : currentVariation
    ? getVariationPrice(product?.price, currentVariation.price) : readMoneyAmount(product?.price);
  const currentOriginalPrice = variationsMalformed ? null : readMoneyAmount(currentVariation ? currentVariation.originalPrice : product?.originalPrice);
  const currentWeight = currentVariation ? currentVariation.weight : product?.weight;
  const discount = currentPrice !== null && currentOriginalPrice !== null && currentOriginalPrice > currentPrice
    ? Math.round(((currentOriginalPrice - currentPrice) / currentOriginalPrice) * 100)
    : 0;
  const reviewCount = numberOrNull(product?.reviewCount) ?? reviews.length;
  const averageRating = numberOrNull(product?.rating) ?? 0;
  const productUrl = id ? getCanonicalUrl(`/product/${encodeURIComponent(id)}`) : undefined;
  const productDescription = product?.description || 'Découvrez ce produit du terroir tunisien sur ROOT history.';

  useEffect(() => {
    setQuantity((previous) => Math.min(previous, Math.max(1, availableStock)));
  }, [availableStock]);

  const handleAddToCart = async () => {
    if (!product || !isInStock || currentPrice === null) return;
    if (!isAuthenticated) {
      toast.error('Connectez-vous pour ajouter ce produit au panier.');
      navigate('/login', { state: { from: { pathname: `/product/${id}` } } });
      return;
    }
    try {
      await updateCart({
        productId: product._id,
        variationId: currentVariation?._id,
        quantity: Math.min(quantity, availableStock),
        increment: true,
      }).unwrap();
      navigate('/panier');
    } catch (caught) {
      const apiError = caught as { status?: number; data?: { message?: string } };
      if (apiError.status === 401) {
        toast.error('Connectez-vous pour ajouter ce produit au panier.');
        navigate('/login', { state: { from: { pathname: `/product/${id}` } } });
      } else {
        toast.error(apiError.data?.message || "Impossible d'ajouter ce produit au panier. Réessayez.");
      }
    }
  };

  const handleSubmitReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!isAuthenticated) {
      toast.error('Veuillez vous connecter pour laisser un avis.');
      return;
    }
    if (!id || !rating || !comment.trim()) {
      toast.error('Veuillez remplir tous les champs.');
      return;
    }
    try {
      await createReview({ id, rating, comment: comment.trim() }).unwrap();
      toast.success('Votre avis a été publié avec succès.');
      setRating(5);
      setComment('');
      refetch();
    } catch (caught) {
      const apiError = caught as { data?: { message?: string } };
      toast.error(apiError.data?.message || "Erreur lors de la publication de l'avis.");
    }
  };

  if ((isLoading || isFetching) && !product) {
    return (
      <div role="status" className="flex min-h-[55vh] flex-col items-center justify-center bg-white px-4 text-[#4B2E05]">
        <Loader2 className="mb-4 h-9 w-9 animate-spin text-[#357A32]" aria-hidden="true" />
        <p className="font-seasons text-sm">Préparation de la fiche produit…</p>
      </div>
    );
  }

  if (isError || !product) {
    const notFound = !isError || (error && 'status' in error && error.status === 404);
    return (
      <div className="flex min-h-[55vh] items-center justify-center bg-white px-4 py-12">
        <Helmet><meta name="robots" content="noindex, nofollow" /></Helmet>
        <div role="alert" className="w-full max-w-md rounded-3xl border border-[#ece8df] bg-white p-8 text-center shadow-sm">
          <AlertCircle className="mx-auto mb-4 h-10 w-10 text-[#a25242]" aria-hidden="true" />
          <h1 className="font-seasons text-2xl text-[#4B2E05]">{notFound ? 'Produit introuvable' : 'Fiche produit indisponible'}</h1>
          <p className="mt-3 text-sm leading-relaxed text-gray-600">
            {notFound ? "Ce produit n'est plus disponible dans notre boutique." : "Nous n'avons pas pu charger ce produit. Vérifiez votre connexion et réessayez."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!notFound && <button type="button" onClick={() => refetch()} className="rounded-xl bg-[#357A32] px-5 py-3 text-sm font-semibold text-white hover:bg-[#285d26]">Réessayer</button>}
            <Link to="/products" className="rounded-xl border border-[#d9d3c7] px-5 py-3 text-sm font-semibold text-[#4B2E05] hover:border-[#357A32] hover:text-[#357A32]">Retour à la boutique</Link>
          </div>
        </div>
      </div>
    );
  }

  const jsonLd = {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: product.name,
    ...(images.length ? { image: images } : {}),
    description: productDescription,
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    ...(currentPrice !== null ? {
      offers: {
        '@type': 'Offer',
        url: productUrl,
        priceCurrency: 'TND',
        price: currentPrice,
        ...(stockKnown ? { availability: isInStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } : {}),
      },
    } : {}),
  };

  return (
    <div className="min-h-screen bg-white pb-16 sm:pb-24">
      <Helmet>
        <title>{`${product.name} | ROOT history`}</title>
        <meta name="robots" content={publicContentRobots()} />
        <meta name="description" content={productDescription.slice(0, 160)} />
        <meta property="og:title" content={`${product.name} | ROOT history`} />
        <meta property="og:description" content={productDescription.slice(0, 160)} />
        {images[0] && <meta property="og:image" content={images[0]} />}
        <meta property="og:type" content="product" />
        {productUrl && <link rel="canonical" href={productUrl} />}
        {productUrl && <meta property="og:url" content={productUrl} />}
        {currentPrice !== null && <meta property="product:price:amount" content={String(currentPrice)} />}
        {currentPrice !== null && <meta property="product:price:currency" content="TND" />}
        {productUrl && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
      </Helmet>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <Link to="/products" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#4B2E05] transition-colors hover:text-[#357A32] sm:mb-8">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Retour à la boutique
        </Link>

        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-2 lg:gap-14 xl:gap-20">
          <div className="space-y-3">
            <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-3xl border border-[#ece8df] bg-white sm:aspect-square">
              {currentImage && currentImage !== failedImage ? (
                <img
                  src={currentImage}
                  alt={product.name}
                  className="absolute inset-0 h-full w-full object-cover object-center"
                  onError={() => setFailedImage(currentImage)}
                  loading="eager"
                />
              ) : (
                <div role="img" aria-label="Image du produit indisponible" className="flex flex-col items-center gap-3 p-6 text-center text-[#8b9684]">
                  <ImageOff className="h-10 w-10" aria-hidden="true" />
                  <span className="text-sm">Image indisponible</span>
                </div>
              )}
              {discount > 0 && <span className="absolute left-4 top-4 rounded-full bg-[#4B2E05] px-3 py-1.5 text-xs font-bold text-white">−{discount} %</span>}
            </div>
            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-2" aria-label="Photos du produit">
                {images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => { setSelectedImageIndex(index); setFailedImage(null); }}
                    aria-label={`Voir la photo ${index + 1}`}
                    aria-pressed={selectedImageIndex === index}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white sm:h-20 sm:w-20 ${selectedImageIndex === index ? 'border-[#357A32]' : 'border-transparent'}`}
                  >
                    <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col lg:py-2">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#66835b]">{product.category || 'Terroir tunisien'}</span>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isInStock ? 'bg-[#eaf3e6] text-[#357A32]' : 'bg-[#f8eae7] text-[#9c4d40]'}`}>
                {!stockKnown ? 'Disponibilité à confirmer' : isInStock ? 'En stock' : 'Épuisé'}
              </span>
            </div>
            <h1 className="font-seasons text-3xl leading-tight text-[#4B2E05] sm:text-4xl xl:text-5xl">{product.name}</h1>
            <a href="#avis" className="mt-4 inline-flex w-fit items-center gap-2 text-sm text-gray-600 hover:text-[#357A32]">
              {reviewCount > 0 && <Star className="h-4 w-4 fill-[#d6a846] text-[#d6a846]" aria-hidden="true" />}
              {reviewCount > 0 ? `${averageRating} / 5 · ${reviewCount} avis` : 'Aucun avis pour le moment'}
            </a>

            <div className="mt-6 flex flex-wrap items-baseline gap-3 border-b border-[#e9e5dc] pb-6">
              <span className="font-seasons text-3xl font-bold text-[#4B2E05] sm:text-4xl">
                {currentPrice === null ? 'Prix à confirmer' : <>{currentPrice.toFixed(3)} <span className="text-lg">DT</span></>}
              </span>
              {discount > 0 && currentOriginalPrice !== null && <span className="text-base text-gray-400 line-through">{currentOriginalPrice.toFixed(3)} DT</span>}
            </div>

            {variations.length > 1 && (
              <div className="mt-6">
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-gray-500">Choisir le format</p>
                <div className="flex flex-wrap gap-2">
                  {variations.map((variation, index) => (
                    <button
                      key={variation._id || index}
                      type="button"
                      onClick={() => { setSelectedVariationIndex(index); setQuantity(1); }}
                      aria-pressed={selectedVariationIndex === index}
                      className={`rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${selectedVariationIndex === index ? 'border-[#357A32] bg-[#edf5e9] text-[#285d26]' : 'border-[#e8e5dc] bg-white text-[#4B2E05] hover:border-[#357A32]'}`}
                    >
                      {variation.weight || `Format ${index + 1}`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {product.description && <p className="mt-6 font-seasons text-sm leading-7 text-gray-600 sm:text-base">{product.description}</p>}

            <dl className="mt-6 grid grid-cols-2 gap-4 rounded-2xl border border-[#ece8df] bg-white p-5">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-gray-500">Poids net</dt>
                <dd className="mt-1 font-seasons text-sm text-[#4B2E05] sm:text-base">{currentWeight || 'Non renseigné'}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-gray-500">Origine</dt>
                <dd className="mt-1 font-seasons text-sm text-[#4B2E05] sm:text-base">{product.origin || 'Non renseignée'}</dd>
                {producer?.slug && <dd className="mt-1"><Link to={`/producteurs/${producer.slug}`} className="text-sm font-medium text-[#357A32] underline underline-offset-4">Produit par {producer.name}{producer.locality ? ` · ${producer.locality}` : ''}</Link></dd>}
                {producer?.isPartnerSeller && <dd className="mt-2 text-xs text-gray-600">Vendu par un producteur partenaire — <Link to="/partenaires" className="font-semibold text-[#357A32] underline underline-offset-2">devenir partenaire ?</Link></dd>}
              </div>
              {ingredients.length > 0 && (
                <div className="col-span-2 border-t border-[#f0ede7] pt-4">
                  <dt className="text-xs font-bold uppercase tracking-wider text-gray-500">Ingrédients</dt>
                  <dd className="mt-2 font-seasons text-sm leading-relaxed text-[#4B2E05]">{ingredients.join(', ')}</dd>
                </div>
              )}
              {benefits.length > 0 && (
                <div className="col-span-2 border-t border-[#f0ede7] pt-4">
                  <dt className="text-xs font-bold uppercase tracking-wider text-gray-500">Bienfaits</dt>
                  <dd className="mt-2 flex flex-wrap gap-2">{benefits.map((benefit, index) => <span key={`${benefit}-${index}`} className="rounded-full bg-[#edf5e9] px-3 py-1 text-xs font-medium text-[#357A32]">{benefit}</span>)}</dd>
                </div>
              )}
            </dl>

            <div className="mt-6 flex flex-wrap items-stretch gap-3">
              <div role="group" aria-label="Quantité" className="flex h-12 items-center rounded-xl border border-[#e3dfd5] bg-white">
                <button type="button" aria-label="Diminuer la quantité" disabled={quantity <= 1 || !isInStock} onClick={() => setQuantity((previous) => Math.max(1, previous - 1))} className="flex h-full w-11 items-center justify-center text-[#4B2E05] disabled:opacity-40"><Minus className="h-4 w-4" aria-hidden="true" /></button>
                <span aria-live="polite" className="w-8 text-center text-sm font-semibold text-[#4B2E05]">{quantity}</span>
                <button type="button" aria-label="Augmenter la quantité" disabled={!isInStock || quantity >= availableStock} onClick={() => setQuantity((previous) => Math.min(availableStock, previous + 1))} className="flex h-full w-11 items-center justify-center text-[#4B2E05] disabled:opacity-40"><Plus className="h-4 w-4" aria-hidden="true" /></button>
              </div>
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!isInStock || currentPrice === null || isAdding}
                className="flex h-12 min-w-[180px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#357A32] px-5 text-sm font-bold text-white transition-colors hover:bg-[#285d26] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
              >
                {isAdding ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShoppingCart className="h-4 w-4" aria-hidden="true" />}
                {!stockKnown ? 'Disponibilité à confirmer' : !isInStock ? 'Épuisé' : currentPrice === null ? 'Prix à confirmer' : 'Ajouter au panier'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <section id="avis" className="mx-auto mt-10 max-w-7xl scroll-mt-28 border-t border-[#e9e5dc] px-4 pt-10 sm:mt-16 sm:px-6 lg:px-8" aria-labelledby="reviews-title">
        <h2 id="reviews-title" className="font-seasons text-2xl text-[#4B2E05] sm:text-3xl">Avis clients</h2>
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="h-fit rounded-2xl border border-[#ece8df] bg-white p-6">
            <h3 className="font-seasons text-lg text-[#4B2E05]">Laissez votre avis</h3>
            {!isAuthenticated ? (
              <p className="mt-4 text-sm leading-relaxed text-gray-600"><Link to="/login" state={{ from: { pathname: `/product/${id}` } }} className="font-semibold text-[#357A32] underline underline-offset-4">Connectez-vous</Link> pour laisser un avis.</p>
            ) : (
              <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
                <fieldset>
                  <legend className="mb-2 text-xs font-bold uppercase text-gray-500">Votre note</legend>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" aria-label={`${star} étoile${star > 1 ? 's' : ''}`} aria-pressed={rating === star} onClick={() => setRating(star)}><Star className={`h-6 w-6 ${rating >= star ? 'fill-[#d6a846] text-[#d6a846]' : 'text-gray-300'}`} aria-hidden="true" /></button>)}
                  </div>
                </fieldset>
                <label className="block text-xs font-bold uppercase text-gray-500" htmlFor="review-comment">Votre commentaire</label>
                <textarea id="review-comment" required value={comment} onChange={(event) => setComment(event.target.value)} rows={4} className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-[#357A32]" placeholder="Qu'avez-vous pensé de ce produit ?" />
                <button type="submit" disabled={isSubmittingReview} className="flex w-full items-center justify-center rounded-xl bg-[#4B2E05] px-4 py-3 text-sm font-semibold text-white hover:bg-[#357A32] disabled:opacity-60">{isSubmittingReview ? <Loader2 className="h-5 w-5 animate-spin" aria-label="Publication en cours" /> : 'Publier mon avis'}</button>
              </form>
            )}
          </div>
          <div className="space-y-4 lg:col-span-2">
            {reviews.length > 0 ? reviews.map((review, index) => {
              const date = review.createdAt ? new Date(review.createdAt) : null;
              return (
                <article key={review._id || index} className="rounded-2xl border border-[#ece8df] bg-white p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div><p className="font-semibold text-[#4B2E05]">{review.name || 'Client'}</p>{date && !Number.isNaN(date.getTime()) && <time dateTime={date.toISOString()} className="mt-1 block text-xs text-gray-500">{date.toLocaleDateString('fr-FR')}</time>}</div>
                    <span className="inline-flex items-center gap-1 text-sm text-[#86651d]"><Star className="h-4 w-4 fill-[#d6a846] text-[#d6a846]" aria-hidden="true" /> {review.rating} / 5</span>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-gray-600">{review.comment}</p>
                </article>
              );
            }) : <div className="rounded-2xl border border-dashed border-[#ded9ce] bg-white p-8 text-center text-sm text-gray-600">Aucun avis pour le moment. Soyez le premier !</div>}
          </div>
        </div>
      </section>
    </div>
  );
};

export default ProductDetail;
