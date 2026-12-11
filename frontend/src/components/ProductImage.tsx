import React from 'react';
import {
  productImage,
  productImageSize,
  productImageSrcSet,
} from '../utils/productImage';

interface ProductImageProps {
  /** URL brute telle qu'enregistrée en base (Cloudinary ou fichier local). */
  image?: string | null;
  alt: string;
  /** Largeur demandée au navigateur, en pixels CSS. */
  width: number;
  /** Attribut `sizes` pour laisser le navigateur choisir la variante. */
  sizes?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  /** Dimensions intrinsèques déclarées (sinon déduites de l'image). */
  widthAttr?: number;
  heightAttr?: number;
}

/**
 * P1-21 : un seul composant pour les photos du catalogue, afin que chaque
 * `<img>` porte des dimensions intrinsèques (pas de décalage de mise en page)
 * et, quand des variantes existent réellement, un `srcset`.
 */
const ProductImage: React.FC<ProductImageProps> = ({
  image,
  alt,
  width,
  sizes,
  className,
  loading = 'lazy',
  fetchPriority,
  widthAttr,
  heightAttr,
}) => {
  const dimensions = productImageSize(image);
  const srcSet = productImageSrcSet(image);

  return (
    <img
      src={productImage(image, width)}
      srcSet={srcSet || undefined}
      sizes={srcSet ? (sizes ?? `${width}px`) : undefined}
      width={widthAttr ?? dimensions.width}
      height={heightAttr ?? dimensions.height}
      alt={alt}
      className={className}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
    />
  );
};

export default ProductImage;
