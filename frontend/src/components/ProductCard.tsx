import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Star, ShoppingCart, Loader2, Eye } from 'lucide-react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Product } from '../types';
import { useUpdateCartMutation } from '../state/apiService';
import { selectUser } from '../state/slices/userSlice';
import ProductImage from './ProductImage';
import { getProductPriceRange, getVariationPrice, hasValidProductVariations, readMoneyAmount } from '../utils/pricing';
import { getProductStockStatus } from '../utils/stock';

interface ProductCardProps {
    product: Product;
    /** Sur l'accueil, laisser les noms de la sélection entièrement lisibles. */
    showFullName?: boolean;
}

const ProductCard: React.FC<ProductCardProps> = ({ product, showFullName = false }) => {
    const navigate = useNavigate();
    const { isAuthenticated } = useSelector(selectUser);
    const variationsValid = Array.isArray(product.variations) && hasValidProductVariations(product.variations);
    const variations = variationsValid ? product.variations! : [];
    const hasVariations = variations.length > 0;
    // Une fourchette n'est complète que si tous les prix sont connus.
    const priceRange = getProductPriceRange(product);
    const pricesKnown = priceRange !== null;
    const minPrice = priceRange?.min ?? null;
    const maxPrice = priceRange?.max ?? null;
    const stockStatus = getProductStockStatus(product);
    const canAct = stockStatus === 'available' && (hasVariations || minPrice !== null);

    const [updateCart, { isLoading: isAdding, isSuccess }] = useUpdateCartMutation();

    const percentage = (price: number | null, original: number | null) =>
        price !== null && original !== null && original > price
            ? Math.round(((original - price) / original) * 100) : 0;
    const discountPercentage = !pricesKnown ? 0 : hasVariations
        ? variations.reduce((max, variation) => Math.max(max, percentage(
            getVariationPrice(product.price, variation.price), readMoneyAmount(variation.originalPrice),
          )), 0)
        : percentage(minPrice, readMoneyAmount(product.originalPrice));
    const handleAddToCart = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (!canAct) return;
        // Un produit avec formats doit d'abord être choisi sur sa fiche.
        if (hasVariations) {
            navigate(`/product/${product._id}`);
            return;
        }
        if (!isAuthenticated) {
            toast.error('Connectez-vous pour ajouter ce produit au panier.');
            navigate('/login', { state: { from: { pathname: `/product/${product._id}` } } });
            return;
        }
        try {
            await updateCart({ productId: product._id, quantity: 1, increment: true }).unwrap();
            toast.success('Produit ajouté au panier.');
        } catch (err) {
            const apiError = err as { status?: number; data?: { message?: string } };
            if (apiError.status === 401) {
                toast.error('Votre session a expiré. Reconnectez-vous.');
                navigate('/login', { state: { from: { pathname: `/product/${product._id}` } } });
            } else {
                toast.error(apiError.data?.message || "Impossible d'ajouter ce produit au panier.");
            }
        }
    };

    return (
    <Link to={`/product/${product._id}`} className="group block w-full">
        <div className={`flex flex-col bg-white rounded-2xl overflow-hidden transition-all duration-500 border border-gray-100 hover:border-[#357A32]/20 hover:shadow-[0_15px_35px_rgba(0,0,0,0.05)] ${showFullName ? 'h-[340px]' : 'h-[300px]'} md:h-[500px]`}>
            
            {/* 1. Image & Badges */}
            <div className="relative h-48 md:h-64 overflow-hidden bg-gray-50 flex-shrink-0">
                <ProductImage
                    src={product.images?.[0]}
                    alt={product.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    loading="lazy"
                />
{discountPercentage > 0 && (
    <div className="absolute top-2 right-2 bg-rose-500 text-white text-[10px] font-bold px-2 py-1 rounded-md shadow-md">
      -{discountPercentage}%
    </div>
  )}
                {/* Badge Promo */}
                {discountPercentage > 0 && (
                    <div className="absolute top-2 left-2 md:top-4 md:left-4 bg-[#4B2E05] text-white px-2 py-0.5 md:px-3 md:py-1 rounded-lg text-[8px] md:text-[10px] font-bold tracking-widest uppercase shadow-xl">
                        -{discountPercentage}%
                    </div>
                )}

                {/* Ne pas annoncer une rupture lorsque le stock est inconnu. */}
                {stockStatus !== 'available' && (
                    <div className="absolute inset-0 bg-white/80 backdrop-blur-[2px] flex items-center justify-center">
                        <span className="text-[#4B2E05] font-serif italic font-bold border-b-2 border-[#4B2E05] text-sm md:text-base">
                            {stockStatus === 'out_of_stock' ? 'Épuisé' : 'Disponibilité à confirmer'}
                        </span>
                    </div>
                )}

                {/* Quick View */}
                <div className="absolute top-3 right-3 opacity-0 translate-y-[-10px] md:group-hover:opacity-100 md:group-hover:translate-y-0 transition-all duration-500 hidden md:block">
                    <div className="bg-white/90 backdrop-blur-sm p-2 rounded-full shadow-lg text-[#357A32]">
                        <Eye className="h-4 w-4" />
                    </div>
                </div>
            </div>

            {/* 2. Contenu Texte */}
            <div className="p-3 md:p-6 flex flex-col flex-grow min-h-[180px]">
                <div className="flex justify-between items-start">
                    <span className="text-[8px] md:text-[10px] font-bold text-[#357A32] uppercase tracking-[0.1em] md:tracking-[0.15em]">
                        {product.category || "Terroir"}
                    </span>
                    <div className="flex items-center">
                        <Star className="h-2.5 w-2.5 md:h-3 md:w-3 text-yellow-400 fill-current" />
                        <span className="text-xs md:text-base ml-1">{product.rating}</span>
                    </div>
                </div>

                <h3 className={`font-seasons text-base text-[#4B2E05] mt-1 mb-1 group-hover:text-[#357A32] transition-colors leading-tight ${showFullName ? 'min-h-[2.5rem] break-words md:min-h-[3.5rem] md:text-xl' : 'line-clamp-1 md:text-2xl'}`}>
                    {product.name}
                </h3>

                {/* 3. Prix & Action */}
                <div className="mt-2 md:mt-4 flex items-center justify-between">
                    <div className="flex flex-col">
                        <span className="text-sm md:text-xl font-seasons text-[#4B2E05] font-bold">
                            {minPrice === null || maxPrice === null ? 'Prix à confirmer' : <>
                                {hasVariations && minPrice !== maxPrice
                                    ? `${minPrice.toFixed(3)} - ${maxPrice.toFixed(3)}`
                                    : minPrice.toFixed(3)}
                                <span className="text-[10px] md:text-lg ml-1">DT</span>
                            </>}
                        </span>
                    </div>

                    <button
                        type="button"
                        aria-label={hasVariations ? `Voir les formats de ${product.name}` : `Ajouter ${product.name} au panier`}
                        onClick={handleAddToCart}
                        disabled={!canAct || isAdding}
                        className={`relative flex items-center justify-center h-9 w-9 md:h-12 md:w-12 rounded-lg md:rounded-xl transition-all duration-300 ${
                            canAct
                                ? 'bg-[#4B2E05] hover:bg-[#357A32] text-white shadow-md active:scale-95'
                                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        }`}
                        title={hasVariations ? "Voir les options" : "Ajouter au panier"}
                    >
                        {isAdding ? (
                            <Loader2 className="h-4 w-4 md:h-5 md:w-5 animate-spin" />
                        ) : (
                            <ShoppingCart className="h-4 w-4 md:h-5 md:w-5" />
                        )}

                        {isSuccess && (
                            <span className="absolute -top-1 -right-1 bg-[#357A32] text-white text-[8px] w-3 h-3 md:w-4 md:h-4 flex items-center justify-center rounded-full border border-white animate-ping"></span>
                        )}
                    </button>
                </div>

                {/* 4. Détails Techniques */}
                <div className="mt-3 pt-3 border-t border-gray-100 hidden md:flex items-center justify-between text-sm">
                    <div className="tracking-tight text-gray-600">
                        <span className="font-seasons">
                            {!variationsValid ? 'Format à confirmer' : hasVariations
                                ? `${variations.length} formats`
                                : (typeof product.weight === 'string' && product.weight.trim() ? product.weight : 'Format non renseigné')
                            }
                        </span>
                        <span className="mx-2 text-gray-300">•</span>
                        <span className="font-seasons">{product.origin}</span>
                    </div>

                </div>
            </div>
        </div>
    </Link>
);

};

export default ProductCard;
