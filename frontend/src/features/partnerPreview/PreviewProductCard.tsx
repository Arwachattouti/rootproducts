import { useEffect, useState } from 'react';
import ProductImage from '../../components/ProductImage';
import { getProductPriceRange } from '../../utils/pricing';
import { getProductStockStatus } from '../../utils/stock';
import type { PreviewProduct } from './previewCatalog';

const priceLabel = (product: PreviewProduct): string => {
  const price = getProductPriceRange(product);
  if (!price) return 'Prix non renseigné';
  if (price.min === price.max) return `${price.min.toFixed(3)} DT`;
  return `${price.min.toFixed(3)} – ${price.max.toFixed(3)} DT`;
};

/** Une fiche consultable mais jamais commandable depuis l'aperçu. */
export const PreviewProductCard = ({ product }: { product: PreviewProduct }) => {
  const example = product.previewSource === 'example';
  const stock = getProductStockStatus(product);
  const [localPhoto, setLocalPhoto] = useState<string>();
  useEffect(() => {
    if (!example || !product.previewPhoto || typeof URL.createObjectURL !== 'function') {
      setLocalPhoto(undefined);
      return;
    }
    const url = URL.createObjectURL(product.previewPhoto);
    setLocalPhoto(url);
    return () => URL.revokeObjectURL(url);
  }, [example, product.previewPhoto]);
  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white text-left shadow-sm">
      <div className="relative h-40 bg-gray-50 sm:h-52">
        <ProductImage
          src={example ? localPhoto : product.images[0]}
          alt={example && product.previewPhotoAlt?.trim() ? product.previewPhotoAlt : product.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
        <span className={`absolute left-2 top-2 rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${example ? 'bg-amber-100 text-amber-950' : 'bg-white/95 text-[#315f32]'}`}>
          {example ? 'Exemple fictif' : 'Produit existant'}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3 sm:p-5">
        <p className="break-words text-xs font-semibold uppercase tracking-wide text-[#66835b]">{product.category || 'Catégorie non renseignée'}</p>
        <h3 className="break-words font-seasons text-base font-semibold text-[#4B2E05] sm:text-lg">{product.name}</h3>
        <p className="text-sm font-bold text-[#315f32]">{example ? 'Prix fictif : ' : ''}{priceLabel(product)}</p>
        <p className="text-xs text-gray-600">
          {stock === 'available' ? 'Stock indiqué disponible' : stock === 'out_of_stock' ? 'Stock indiqué épuisé' : 'Stock non renseigné'}
        </p>
        <details className="mt-auto border-t border-gray-100 pt-3 text-sm text-gray-700">
          <summary aria-label={`Voir la fiche de ${product.name}`} className="min-h-9 cursor-pointer font-semibold text-[#315f32] underline underline-offset-2">Voir la fiche</summary>
          {product.description && <p className="mt-2 whitespace-pre-line break-words leading-6">{product.description}</p>}
          {product.origin && <p className="mt-2 break-words"><strong>Origine :</strong> {product.origin}</p>}
          {product.weight && <p className="mt-2 break-words"><strong>Format :</strong> {product.weight}</p>}
          {example && <p className="mt-3 text-xs text-amber-900">Simulation : la photo reste dans cet onglet et n’est jamais envoyée.</p>}
        </details>
      </div>
    </article>
  );
};
