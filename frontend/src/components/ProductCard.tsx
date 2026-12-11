import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Star, ShoppingCart, Loader2, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import { Product } from '../types';
import { useUpdateCartMutation } from '../state/apiService';
import { useSelector } from 'react-redux';
import { selectUser } from '../state/slices/userSlice';
import { addGuestCartLine } from '../utils/guestCart';
import ProductImage from './ProductImage';
import { productPath } from '../utils/productUrl';

interface ProductCardProps {
    product: Product;
}

const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
    const navigate = useNavigate();
    const hasVariations = product.variations && product.variations.length > 0;
    
    const minPrice = hasVariations 
        ? Math.min(...product.variations!.map(v => v.price)) 
        : (product.price || 0);
    const maxPrice = hasVariations 
        ? Math.max(...product.variations!.map(v => v.price)) 
        : (product.price || 0);

    const isInStock = hasVariations 
        ? product.variations!.some(v => v.countInStock > 0)
        : (product.countInStock || 0) > 0;

    const [updateCart, { isLoading: isAdding, isSuccess }] = useUpdateCartMutation();
    const { isAuthenticated } = useSelector(selectUser);

    const discountPercentage = hasVariations
        ? Math.max(...product.variations!.map(v => 
            v.originalPrice && v.originalPrice > v.price 
                ? Math.round(((v.originalPrice - v.price) / v.originalPrice) * 100) 
                : 0
          ))
        : (product.originalPrice && product.originalPrice > (product.price || 0)
            ? Math.round(((product.originalPrice - (product.price || 0)) / product.originalPrice) * 100)
            : 0);
    const handleAddToCart = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (!isInStock) return;
        // P0-3 : le visiteur n'a pas de session. Sa sélection est conservée dans
        // le navigateur et rejoindra son compte au moment de la commande, au
        // lieu de le renvoyer vers une page de connexion.
        if (!isAuthenticated) {
            addGuestCartLine({ productId: product._id, quantity: 1 });
            toast.success('Ajouté à votre panier');
            return;
        }
        try {
            await updateCart({ productId: product._id, quantity: 1 }).unwrap();
        } catch (err) {
            console.error("Erreur ajout panier:", err);
            if ((err as { status?: number }).status === 401) {
                navigate('/login');
            } else {
                toast.error('Le produit n’a pas pu être ajouté au panier.');
            }
        }
    };

    return (
    <Link to={productPath(product)} className="group block w-full">
        <div className="flex flex-col bg-white rounded-2xl overflow-hidden transition-all duration-500 border border-gray-100 hover:border-[#357A32]/20 hover:shadow-[0_15px_35px_rgba(0,0,0,0.05)] h-[300px] md:h-[500px] ">
            
            {/* 1. Image & Badges */}
            <div className="relative h-48 md:h-64 overflow-hidden bg-gray-50 flex-shrink-0">
                <ProductImage
                    image={product.images?.[0]}
                    alt={product.name}
                    width={640}
                    sizes="(min-width: 768px) 33vw, 100vw"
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

                {/* Badge Rupture */}
                {!isInStock && (
                    <div className="absolute inset-0 bg-white/80 backdrop-blur-[2px] flex items-center justify-center">
                        <span className="text-[#4B2E05] font-serif italic font-bold border-b-2 border-[#4B2E05] text-sm md:text-base">
                            Épuisé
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
                    {/* P0-5 : une étoile jaune à côté de « 0 » se lit comme une
                        mauvaise note, et une note sans avis est inventée. On
                        n'affiche la note que si des avis publiés existent. */}
                    {Number(product.reviewCount) > 0 ? (
                        <div className="flex items-center">
                            <Star
                                className="h-2.5 w-2.5 md:h-3 md:w-3 text-[#A34A06] fill-current"
                                aria-hidden="true"
                            />
                            <span className="text-xs md:text-base ml-1">
                                {Number(product.rating).toFixed(1)}
                                <span className="sr-only">
                                    {' '}sur 5, {product.reviewCount} avis vérifiés
                                </span>
                            </span>
                        </div>
                    ) : (
                        <span className="text-[10px] md:text-xs text-[#4B2E05]/70">Aucun avis</span>
                    )}
                </div>

                <h3 className="font-seasons text-base md:text-2xl text-[#4B2E05] mt-1 mb-1 line-clamp-1 md:line-clamp-1 group-hover:text-[#357A32] transition-colors leading-tight">
                    {product.name}
                </h3>

                {/* 3. Prix & Action */}
                <div className="mt-2 md:mt-4 flex items-center justify-between">
                    <div className="flex flex-col">
                        <span className="text-sm md:text-xl font-seasons text-[#4B2E05] font-bold">
                            {hasVariations && minPrice !== maxPrice 
                                ? `${minPrice.toFixed(3)} - ${maxPrice.toFixed(3)}` 
                                : minPrice.toFixed(3)
                            } 
                            <span className="text-[10px] md:text-lg ml-1">DT</span>
                        </span>
                    </div>

                    <button
                        onClick={handleAddToCart}
                        disabled={!isInStock || isAdding}
                        className={`relative flex items-center justify-center h-9 w-9 md:h-12 md:w-12 rounded-lg md:rounded-xl transition-all duration-300 ${
                            isInStock
                                ? 'bg-[#4B2E05] hover:bg-[#357A32] text-white shadow-md active:scale-95'
                                : 'bg-gray-100 text-gray-500 cursor-not-allowed'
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
                            {hasVariations 
                                ? `${product.variations!.length} formats` 
                                : (product.weight || "N/A")
                            }
                        </span>
                        <span className="mx-2 text-gray-500">•</span>
                        <span className="font-seasons">{product.origin}</span>
                    </div>

                    <div className="flex items-center gap-2 text-[#357A32] font-bold bg-green-50 px-2 py-0.5 rounded border border-green-100">
                        <div className="w-1 h-1 bg-[#357A32] rounded-full animate-pulse"></div>
                        <span className="text-[9px] uppercase">Pur</span>
                    </div>
                </div>
            </div>
        </div>
    </Link>
);

};

export default ProductCard;
