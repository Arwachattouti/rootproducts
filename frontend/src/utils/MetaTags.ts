import { getCanonicalUrl } from './canonical';
import { readStockCount } from './stock';
import { getVariationPrice, hasValidProductVariations, readMoneyAmount } from './pricing';

/**
 * Meta Tags Management Utility
 * Handles dynamic meta tags, Open Graph, Twitter Cards, and Schema.org data
 */

export interface MetaTagsConfig {
  title?: string;
  description?: string;
  keywords?: string[];
  canonical?: string;
  image?: string;
  imageAlt?: string;
  type?: string;
  author?: string;
  publishedDate?: string;
  modifiedDate?: string;
  openGraph?: {
    title?: string;
    description?: string;
    image?: string;
    url?: string;
    type?: string;
  };
  twitterCard?: {
    card?: string;
    title?: string;
    description?: string;
    image?: string;
    creator?: string;
  };
  schema?: Record<string, unknown>;
}

/**
 * Mettre à jour les meta tags du document
 */
export const updateMetaTags = (config: MetaTagsConfig): void => {
  // Title
  if (config.title) {
    document.title = config.title;
    updateMetaTag('og:title', config.openGraph?.title || config.title);
    updateMetaTag('twitter:title', config.twitterCard?.title || config.title);
  }

  // Description
  if (config.description) {
    updateMetaTag('description', config.description);
    updateMetaTag('og:description', config.openGraph?.description || config.description);
    updateMetaTag('twitter:description', config.twitterCard?.description || config.description);
  }

  // Keywords
  if (config.keywords && config.keywords.length > 0) {
    updateMetaTag('keywords', config.keywords.join(', '));
  }

  // Canonical URL
  if (config.canonical) {
    updateCanonical(config.canonical);
  } else {
    document.querySelector('link[rel="canonical"]')?.remove();
  }

  // Image
  if (config.image) {
    updateMetaTag('og:image', config.image);
    updateMetaTag('og:image:alt', config.imageAlt || config.title || '');
    updateMetaTag('twitter:image', config.twitterCard?.image || config.image);
  }

  // Open Graph
  if (config.openGraph?.url) updateMetaTag('og:url', config.openGraph.url);
  else document.querySelector('meta[property="og:url"]')?.remove();
  if (config.openGraph?.type) updateMetaTag('og:type', config.openGraph.type);

  // Twitter Card
  if (config.twitterCard) {
    if (config.twitterCard.card) updateMetaTag('twitter:card', config.twitterCard.card);
    if (config.twitterCard.creator) updateMetaTag('twitter:creator', config.twitterCard.creator);
  }

  // Author
  if (config.author) {
    updateMetaTag('author', config.author);
  }

  // Published/Modified dates
  if (config.publishedDate) {
    updateMetaTag('article:published_time', config.publishedDate);
  }
  if (config.modifiedDate) {
    updateMetaTag('article:modified_time', config.modifiedDate);
  }

  // Schema.org structured data
  if (config.schema) {
    updateSchemaScript(config.schema);
  } else {
    document.getElementById('schema-org')?.remove();
  }
};

/**
 * Mettre à jour ou créer un meta tag
 */
const updateMetaTag = (name: string, content: string): void => {
  let tag = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`);

  if (!tag) {
    tag = document.createElement('meta');
    const isProperty = name.startsWith('og:') || name.startsWith('twitter:') || name.startsWith('article:');
    if (isProperty) {
      tag.setAttribute('property', name);
    } else {
      tag.setAttribute('name', name);
    }
    document.head.appendChild(tag);
  }

  tag.setAttribute('content', content);
};

/**
 * Mettre à jour le lien canonical
 */
const updateCanonical = (url: string): void => {
  let link = document.querySelector('link[rel="canonical"]');

  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }

  link.setAttribute('href', url);
};

/**
 * Ajouter ou mettre à jour le script schema.org
 */
const updateSchemaScript = (schema: Record<string, unknown>): void => {
  // Supprimer les anciens scripts schema
  const oldScripts = document.querySelectorAll('script[type="application/ld+json"]');
  oldScripts.forEach(script => {
    if (script.id === 'schema-org' || !script.id) {
      script.remove();
    }
  });

  // Créer un nouveau script
  const script = document.createElement('script');
  script.id = 'schema-org';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
};

type ProductMetaInput = {
  _id?: string;
  name: string;
  description?: string;
  category?: string;
  images?: string[];
  benefits?: string[];
  brand?: string;
  price?: number | string | null;
  countInStock?: number | string | null;
  variations?: Array<{ _id?: string; weight?: string | null; price?: number | string | null; countInStock?: number | string | null }> | null;
  reviewCount?: number;
  rating?: number;
};

/**
 * Configurer les meta tags pour une page produit
 */
export const setProductMetaTags = (product: ProductMetaInput, _baseUrl: string = ''): void => {
  // Paramètre historique gardé pour compatibilité ; seule la configuration
  // canonique explicite est utilisée.
  void _baseUrl;
  const productUrl = product._id ? getCanonicalUrl(`/product/${encodeURIComponent(product._id)}`) : undefined;
  const imageUrl = product.images?.[0] || undefined;
  const variationsMalformed = !hasValidProductVariations(product.variations);
  const variation = Array.isArray(product.variations) && !variationsMalformed ? product.variations[0] : undefined;
  const price = variationsMalformed ? null : variation
    ? getVariationPrice(product.price, variation.price) : readMoneyAmount(product.price);
  const stock = variationsMalformed ? null : readStockCount(variation ? variation.countInStock : product.countInStock);

  updateMetaTags({
    title: `${product.name} | ROOT history`,
    description: product.description?.substring(0, 160) || '',
    keywords: [product.name, product.category, ...(product.benefits || [])].filter((value): value is string => Boolean(value)),
    canonical: productUrl,
    image: imageUrl,
    imageAlt: product.name,
    openGraph: {
      title: product.name,
      description: product.description?.substring(0, 160),
      image: imageUrl,
      url: productUrl,
      type: 'product',
    },
    twitterCard: {
      card: 'summary_large_image',
      title: product.name,
      description: product.description?.substring(0, 160),
      image: imageUrl,
    },
    schema: productUrl ? {
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      ...(imageUrl ? { image: imageUrl } : {}),
      ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
      ...(price !== null ? { offers: {
        '@type': 'Offer',
        url: productUrl,
        priceCurrency: 'TND',
        price: String(price),
        ...(stock === null ? {} : { availability: stock >= 1 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' }),
      } } : {}),
      ...(typeof product.rating === 'number' && Number.isFinite(product.rating) && product.rating >= 1 && product.rating <= 5 &&
        typeof product.reviewCount === 'number' && Number.isInteger(product.reviewCount) && product.reviewCount > 0 ? {
          aggregateRating: { '@type': 'AggregateRating', ratingValue: String(product.rating), reviewCount: String(product.reviewCount) },
        } : {}),
    } : undefined,
  });
};

/**
 * Configurer les meta tags pour une page collection
 */
export const setCollectionMetaTags = (
  category: string,
  description: string,
  _baseUrl: string = ''
): void => {
  void _baseUrl; // Compatibilité avec l'ancienne signature, sans domaine de repli.
  const collectionUrl = getCanonicalUrl('/products');

  updateMetaTags({
    title: `${category} | ROOT history`,
    description: description || `Découvrez nos produits ${category}`,
    keywords: [category, 'produits du terroir'],
    canonical: collectionUrl,
    openGraph: {
      title: `${category} | ROOT history`,
      description: description,
      url: collectionUrl,
      type: 'website',
    },
  });
};

/**
 * Configurer les meta tags pour la page d'accueil
 */
export const setHomeMetaTags = (_baseUrl: string = ''): void => {
  void _baseUrl; // Compatibilité avec l'ancienne signature, sans domaine de repli.
  const homeUrl = getCanonicalUrl('/');
  updateMetaTags({
    title: 'ROOT history | Produits du terroir tunisien',
    description: 'Découvrez des produits du terroir tunisien proposés par ROOT history.',
    keywords: ['produits du terroir', 'Tunisie'],
    canonical: homeUrl,
    openGraph: {
      title: 'ROOT history',
      description: 'Découvrez des produits du terroir tunisien proposés par ROOT history.',
      type: 'website',
    },
    schema: homeUrl ? {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'ROOT history',
      url: homeUrl,
    } : undefined,
  });
};

/**
 * Générer un slug à partir du texte
 */
export const slugify = (text: string): string => {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

/**
 * Ajouter un script de suivi (Analytics, Pixel)
 */
export const addTrackingScript = (id: string, src: string, async: boolean = true): void => {
  if (document.getElementById(id)) {
    return; // Script déjà ajouté
  }

  const script = document.createElement('script');
  script.id = id;
  script.src = src;
  script.async = async;
  document.head.appendChild(script);
};

/**
 * Mettre à jour le Open Graph image dynamiquement
 */
export const updateOpenGraphImage = (imageUrl: string, altText: string = ''): void => {
  updateMetaTag('og:image', imageUrl);
  updateMetaTag('og:image:alt', altText);
};

/**
 * Obtenir les meta tags actuels
 */
export const getCurrentMetaTags = (): Record<string, string> => {
  const tags: Record<string, string> = {};

  // Titre
  tags['title'] = document.title;

  // Meta tags
  document.querySelectorAll('meta').forEach(tag => {
    const name = tag.getAttribute('name') || tag.getAttribute('property');
    const content = tag.getAttribute('content');
    if (name && content) {
      tags[name] = content;
    }
  });

  // Canonical
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) {
    tags['canonical'] = canonical.getAttribute('href') || '';
  }

  return tags;
};

/**
 * Précharger une ressource (image, font, etc.)
 */
export const preloadResource = (href: string, as: string, type?: string): void => {
  const link = document.createElement('link');
  link.rel = 'preload';
  link.href = href;
  link.as = as;
  if (type) {
    link.type = type;
  }
  document.head.appendChild(link);
};

/**
 * Précharger le DNS d'un domaine
 */
export const preloadDns = (domain: string): void => {
  const link = document.createElement('link');
  link.rel = 'dns-prefetch';
  link.href = domain.startsWith('http') ? domain : `https://${domain}`;
  document.head.appendChild(link);
};

export default {
  updateMetaTags,
  setProductMetaTags,
  setCollectionMetaTags,
  setHomeMetaTags,
  slugify,
  addTrackingScript,
  updateOpenGraphImage,
  getCurrentMetaTags,
  preloadResource,
  preloadDns,
};
