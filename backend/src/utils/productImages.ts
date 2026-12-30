// L'ancienne photo du Pain andalous n'existe plus chez Cloudinary. On ne
// supprime pas l'URL en base : l'administrateur peut la remplacer, sans faire
// passer une photo générique pour le véritable produit.
const unavailableImages = new Set([
  'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1772568461/images/eicl84j3ai6mce0racfz.jpg',
]);

export const visibleProductImages = <T extends Record<string, any>>(product: T): T => ({
  ...product,
  images: Array.isArray(product.images)
    ? product.images.filter((image: unknown) => typeof image === 'string' && image.trim() && !unavailableImages.has(image))
    : [],
});
