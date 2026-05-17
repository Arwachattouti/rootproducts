/**
 * Image Optimization Utilities
 * Provides helpers for responsive images, lazy loading, and format optimization
 */

export interface ResponsiveImage {
  src: string;
  srcSet: string;
  sizes: string;
  alt: string;
  width?: number;
  height?: number;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync';
}

export interface ImageConfig {
  width: number;
  height: number;
  quality?: number;
  format?: 'webp' | 'avif' | 'jpg' | 'png';
}

/**
 * Générer les srcSet pour différentes résolutions
 */
export const generateSrcSet = (
  baseUrl: string,
  imageName: string,
  widths: number[] = [320, 640, 1024, 1280]
): string => {
  return widths
    .map(width => {
      const params = new URLSearchParams({
        w: width.toString(),
        q: '80',
      });
      return `${baseUrl}/images/${imageName}?${params.toString()} ${width}w`;
    })
    .join(', ');
};

/**
 * Générer les sizes pour responsive images
 */
export const generateSizes = (
  breakpoints: Array<{ maxWidth: number; size: string }> = [
    { maxWidth: 640, size: '100vw' },
    { maxWidth: 1024, size: '50vw' },
    { maxWidth: 1280, size: '33vw' },
  ]
): string => {
  return breakpoints
    .map(bp => `(max-width: ${bp.maxWidth}px) ${bp.size}`)
    .concat(['100vw'])
    .join(', ');
};

/**
 * Créer une image responsive complète
 */
export const createResponsiveImage = (
  imageUrl: string,
  altText: string,
  imageName: string,
  options: {
    baseUrl?: string;
    lazy?: boolean;
    widths?: number[];
    aspectRatio?: string;
  } = {}
): ResponsiveImage => {
  const baseUrl = options.baseUrl || 'https://images.rootproducts.tn';
  const lazy = options.lazy !== false;
  const widths = options.widths || [320, 640, 1024, 1280];

  return {
    src: imageUrl,
    srcSet: generateSrcSet(baseUrl, imageName, widths),
    sizes: generateSizes(),
    alt: altText,
    loading: lazy ? 'lazy' : 'eager',
    decoding: 'async',
  };
};

/**
 * Obtenir l'URL optimisée d'une image
 */
export const getOptimizedImageUrl = (
  imageUrl: string,
  config: ImageConfig = { width: 800, height: 600 }
): string => {
  const params = new URLSearchParams({
    w: config.width.toString(),
    h: config.height.toString(),
    q: (config.quality || 80).toString(),
    fit: 'crop',
  });

  if (config.format) {
    params.set('f', config.format);
  }

  // Si c'est une URL Cloudinary, ajouter les paramètres
  if (imageUrl.includes('cloudinary')) {
    return `${imageUrl}?${params.toString()}`;
  }

  // Sinon, construire une URL avec proxy d'optimisation
  return `/api/v1/images/optimize?url=${encodeURIComponent(imageUrl)}&${params.toString()}`;
};

/**
 * Générer des placeholder blur (LQIP - Low Quality Image Placeholder)
 */
export const generateBlurDataUrl = (
  imageName: string,
  width: number = 10,
  height: number = 10
): string => {
  // Cela retournerait normalement une image très compressée encodée en base64
  // Pour maintenant, retourner un SVG générique
  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${width} ${height}'%3E%3Crect fill='%23f0f0f0' width='${width}' height='${height}'/%3E%3C/svg%3E`;
};

/**
 * Créer une image avec effet blur on load
 */
export const createProgressiveImage = (
  imageUrl: string,
  imageName: string,
  altText: string,
  options: {
    blurDataUrl?: string;
    loadingAnimation?: boolean;
  } = {}
): ResponsiveImage & { placeholder: string } => {
  const responsive = createResponsiveImage(imageUrl, altText, imageName);

  return {
    ...responsive,
    placeholder: options.blurDataUrl || generateBlurDataUrl(imageName),
  };
};

/**
 * Valider les dimensions d'image
 */
export const validateImageDimensions = (
  width: number,
  height: number,
  minWidth: number = 300,
  maxWidth: number = 3000
): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];

  if (width < minWidth) {
    errors.push(`Image width must be at least ${minWidth}px (current: ${width}px)`);
  }

  if (width > maxWidth) {
    errors.push(`Image width must not exceed ${maxWidth}px (current: ${width}px)`);
  }

  if (height === 0) {
    errors.push('Image height cannot be 0');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

/**
 * Obtenir le format d'image supporté par le navigateur
 */
export const getBestImageFormat = (
  userAgent: string
): 'webp' | 'avif' | 'jpg' => {
  // Avif > WebP > JPG (ordre de préférence)
  if (userAgent.includes('Chrome') || userAgent.includes('Edge')) {
    return 'webp'; // Avif nécessite Chrome 85+, WebP compatible plus largement
  }
  if (userAgent.includes('Safari')) {
    // Safari 14+ supporte WebP
    return 'webp';
  }
  return 'jpg'; // Fallback
};

/**
 * Générer des images avec picture element
 */
export const generatePictureElement = (
  imageUrl: string,
  imageName: string,
  altText: string
): {
  sources: Array<{ srcSet: string; type: string }>;
  fallback: ResponsiveImage;
} => {
  const baseUrl = 'https://images.rootproducts.tn';

  return {
    sources: [
      {
        srcSet: generateSrcSet(baseUrl, imageName, [320, 640, 1024, 1280]),
        type: 'image/webp',
      },
      {
        srcSet: generateSrcSet(baseUrl, `${imageName}.jpg`, [320, 640, 1024, 1280]),
        type: 'image/jpeg',
      },
    ],
    fallback: createResponsiveImage(imageUrl, altText, imageName),
  };
};

/**
 * Calculer le width et height basé sur aspect ratio
 */
export const calculateDimensions = (
  containerWidth: number,
  aspectRatio: string
): { width: number; height: number } => {
  const [ratioWidth, ratioHeight] = aspectRatio
    .split(':')
    .map(v => parseFloat(v));

  const width = containerWidth;
  const height = Math.round(containerWidth / (ratioWidth / ratioHeight));

  return { width, height };
};

/**
 * Conseils d'optimisation pour une image
 */
export const getImageOptimizationTips = (
  width: number,
  height: number,
  fileSizeKb: number
): string[] => {
  const tips: string[] = [];

  // Check resolution
  if (width > 2000 || height > 2000) {
    tips.push(`Image resolution ${width}x${height} is very large. Consider reducing to 1920x1440 or smaller.`);
  }

  // Check file size
  if (fileSizeKb > 500) {
    tips.push(`File size ${fileSizeKb}KB is large. Consider compressing using WebP or AVIF format.`);
  }

  // Check aspect ratio
  const aspectRatio = width / height;
  if (aspectRatio > 3 || aspectRatio < 0.33) {
    tips.push('Image aspect ratio is unusual. Standard ratios are 16:9, 4:3, or 1:1.');
  }

  // Recommendations
  if (tips.length === 0) {
    tips.push('Image optimization looks good! ✅');
  }

  return tips;
};

export default {
  generateSrcSet,
  generateSizes,
  createResponsiveImage,
  getOptimizedImageUrl,
  generateBlurDataUrl,
  createProgressiveImage,
  validateImageDimensions,
  getBestImageFormat,
  generatePictureElement,
  calculateDimensions,
  getImageOptimizationTips,
};
