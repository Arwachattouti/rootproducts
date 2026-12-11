/**
 * P1-26 (audit Phase 1) : `/placeholder.png` était référencé trois fois mais
 * n'existait pas dans `public/` — chaque produit sans photo affichait une image
 * cassée. Un seul chemin neutre est désormais utilisé partout.
 *
 * P1-21 (audit Phase 1) : les photos étaient ensuite servies telles quelles —
 * un fichier de 240 à 260 kB pour une vignette de 48 px, sans dimensions
 * déclarées (décalage de mise en page pendant le chargement). Ce module
 * construit les URL d'image et leurs variantes `srcset` :
 *  - Cloudinary : transformation insérée dans le chemin
 *    (`/upload/f_auto,q_auto,w_480/…`), Cloudinary sert alors du WebP/AVIF à
 *    la bonne largeur ;
 *  - fichiers locaux `/images/produits/xxx.jpg` : bascule vers les variantes
 *    WebP réellement générées (`xxx-480.webp`, `xxx-960.webp`) ;
 *  - tout le reste (data:, autres domaines) est renvoyé inchangé.
 *
 * Aucune URL n'est inventée : une variante n'est proposée que pour les chemins
 * dont le fichier existe dans `public/` (couvert par le test unitaire).
 */

/** Chemin neutre quand un produit n'a pas encore de photo. */
export const PRODUCT_IMAGE_PLACEHOLDER = '/images/placeholder.svg';

/** Largeurs de référence pour les `<img srcset>` produits. */
export const PRODUCT_IMAGE_WIDTHS = [320, 640, 960] as const;

/** Fichiers locaux qui possèdent réellement des variantes WebP. */
const LOCAL_WEBP_VARIANTS: Record<string, readonly number[]> = {
  '/images/produits/banadhej.jpg': [480, 960],
  '/images/produits/huile-lentisque.jpg': [480, 960],
  '/images/produits/laurier.jpg': [480, 960],
};

const isCloudinary = (url: string): boolean =>
  /^https?:\/\/res\.cloudinary\.com\//i.test(url);

/**
 * Insère (ou remplace) une transformation Cloudinary dans l'URL.
 * `…/upload/v123/photo.jpg` → `…/upload/f_auto,q_auto,w_480/v123/photo.jpg`
 * Une transformation déjà présente est remplacée, jamais empilée.
 */
export const cloudinaryUrl = (url: string, width: number, quality = 'auto'): string => {
  if (!isCloudinary(url)) return url;

  const marker = '/upload/';
  const index = url.indexOf(marker);
  if (index === -1) return url;

  const before = url.slice(0, index + marker.length);
  let after = url.slice(index + marker.length);

  // Une transformation existante est le premier segment s'il ne commence pas
  // par `v` + chiffres et contient des paramètres (`_` ou `,`).
  const firstSlash = after.indexOf('/');
  const firstSegment = firstSlash === -1 ? after : after.slice(0, firstSlash);
  if (firstSlash !== -1 && !/^v\d+$/.test(firstSegment) && /[_,]/.test(firstSegment)) {
    after = after.slice(firstSlash + 1);
  }

  return `${before}f_auto,q_${quality},w_${width}/${after}`;
};

/** URL d'affichage d'une photo produit, avec repli sûr. */
export const productImage = (url?: string | null, width = 960): string => {
  const safe = url && url.trim() ? url.trim() : PRODUCT_IMAGE_PLACEHOLDER;
  if (isCloudinary(safe)) return cloudinaryUrl(safe, width);
  const variants = LOCAL_WEBP_VARIANTS[safe];
  if (variants) {
    const closest = variants.reduce((best, size) =>
      Math.abs(size - width) < Math.abs(best - width) ? size : best,
    );
    return safe.replace(/\.jpg$/i, `-${closest}.webp`);
  }
  return safe;
};

/** Largeurs réellement disponibles pour cette image (pour `srcset`). */
export const imageWidths = (url?: string | null): readonly number[] => {
  const safe = url && url.trim() ? url.trim() : '';
  if (!safe) return [];
  if (isCloudinary(safe)) return PRODUCT_IMAGE_WIDTHS;
  return LOCAL_WEBP_VARIANTS[safe] ?? [];
};

/**
 * `srcset` prêt à l'emploi. Chaîne vide quand aucune variante n'existe :
 * l'attribut n'est alors pas écrit du tout.
 */
export const productImageSrcSet = (
  url?: string | null,
  widths: readonly number[] = imageWidths(url),
): string => {
  if (!url || !url.trim() || widths.length === 0) return '';
  return widths.map((width) => `${productImage(url, width)} ${width}w`).join(', ');
};

/**
 * Dimensions intrinsèques d'une photo du catalogue, pour éviter le décalage
 * de mise en page. Les photos produits sont en 16/9 ; le visuel de repli est
 * carré.
 */
export const productImageSize = (url?: string | null): { width: number; height: number } =>
  url && url.trim() ? { width: 960, height: 540 } : { width: 600, height: 600 };
