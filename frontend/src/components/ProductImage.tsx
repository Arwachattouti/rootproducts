import { useEffect, useState, type ImgHTMLAttributes } from 'react';

export const PRODUCT_IMAGE_FALLBACK = '/images/produit-indisponible.svg';

// URL connue comme indisponible ; la fiche en base reste intacte pour permettre
// le remplacement par la vraie photo depuis l'administration.
const UNAVAILABLE_IMAGE = 'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1772568461/images/eicl84j3ai6mce0racfz.jpg';

export const isAvailableProductImage = (image: unknown): image is string =>
  typeof image === 'string' && Boolean(image.trim()) && image !== UNAVAILABLE_IMAGE;

type ProductImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> & {
  src?: string | null;
  alt: string;
};

const ProductImage = ({ src, alt, ...props }: ProductImageProps) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const available = isAvailableProductImage(src) && !failed;
  return (
    <img
      {...props}
      src={available ? src : PRODUCT_IMAGE_FALLBACK}
      alt={available ? alt : `Photo indisponible : ${alt}`}
      onError={() => setFailed(true)}
    />
  );
};

export default ProductImage;
