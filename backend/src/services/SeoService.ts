import { selectRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';
import { visibleProductImages } from '../utils/productImages';
import { hasValidProductVariations } from '../utils/productVariations';
import { readMoneyAmount as moneyAmount } from '../utils/money';

interface SeoProduct {
  id?: string;
  _id?: unknown;
  name: string;
  description: string;
  category: string;
  price?: number | string | null;
  countInStock?: number | string | null;
  variations?: Array<{ _id?: string; weight?: string | null; price?: number | string | null; countInStock?: number | string | null }> | null;
  images?: string[];
  brand?: string;
  rating?: number;
  reviewCount?: number;
  sku?: string;
  createdAt?: string;
  updatedAt?: string;
  seo?: { title?: string; description?: string; keywords?: string[] };
}

type SeoRow = Record<string, any>;
const PAGE_SIZE = 500;
const MAX_SITEMAP_URLS = 50_000;
const MAX_SITEMAP_BYTES = 50 * 1024 * 1024;

const stockCount = (value: unknown): number | null => {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+$/.test(value.trim())) return null;
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0 && count <= 2_147_483_647 ? count : null;
};

// Même format initial que la fiche produit : première variante si elle existe.
// Une disponibilité absente ou invalide n'est ni rupture ni garantie de stock.
const offerFor = (product: SeoProduct): { price: number | null; inStock: boolean | null } => {
  if (!hasValidProductVariations(product.variations)) return { price: null, inStock: null };
  const variation = Array.isArray(product.variations) ? product.variations[0] : undefined;
  const price = moneyAmount(variation ? variation.price ?? product.price : product.price);
  const stock = stockCount(variation ? variation.countInStock : product.countInStock);
  return { price, inStock: stock === null ? null : stock >= 1 };
};

const xmlText = (value: string): string => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

/**
 * SEO public : mêmes contenus Supabase que les pages, jamais les modèles
 * historiques MongoDB. Les origines sont choisies par le contrôleur, pas par
 * les en-têtes fournis par le visiteur.
 */
export class SeoService {
  /** Parcours par clé stable, même si PostgREST limite chaque réponse à moins de 500 lignes. */
  private async readRows(table: string, filters: Record<string, any>, select: string): Promise<SeoRow[]> {
    const all: SeoRow[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page = await selectRows(table, {
        select,
        filters: { ...filters, ...(cursor ? { id: { operator: 'gt', value: cursor } } : {}) },
        order: 'id.asc',
        limit: PAGE_SIZE,
      });
      if (page.length === 0) return all;
      const last = page[page.length - 1]?.id;
      if (typeof last !== 'string' || !last || last === cursor || page.length > PAGE_SIZE) {
        throw new Error('SEO_PAGINATION_INVALID');
      }
      all.push(...page);
      if (all.length > MAX_SITEMAP_URLS) throw new Error('SEO_TOO_MANY_URLS');
      cursor = last;
    }
  }

  async generateSitemap(baseUrl: string): Promise<string> {
    const [products, articles, producers, workshops] = await Promise.all([
      this.readRows('products', { isDemo: false }, 'id,updated_at,is_demo'),
      this.readRows('blog_posts', { isPublished: true, isDemo: false }, 'id,updated_at,is_published,is_demo'),
      this.readRows('producers', { status: 'published' }, 'id,slug,updated_at,status'),
      this.readRows('workshops', { status: 'published' }, 'id,slug,updated_at,status'),
    ]);

    const staticPages = [
      ['/', 'daily', 1.0],
      ['/products', 'daily', 0.9],
      ['/about', 'monthly', 0.7],
      ['/contact', 'monthly', 0.7],
      ['/blog', 'weekly', 0.7],
      ['/carte', 'monthly', 0.6],
      ['/producteurs', 'weekly', 0.7],
      ['/ateliers', 'weekly', 0.6],
      ['/atelier-producteurs', 'monthly', 0.5],
      ['/plan-du-site', 'monthly', 0.3],
    ] as const;
    const entries: string[] = staticPages.map(([path, frequency, priority]) =>
      this.buildSitemapEntry(`${baseUrl}${path}`, frequency, priority));

    // Défense supplémentaire : un résultat sans statut explicite n'est pas publié.
    for (const product of products.filter((row) => row.isDemo === false)) {
      entries.push(this.buildSitemapEntry(`${baseUrl}/product/${encodeURIComponent(product.id)}`, 'weekly', 0.8, product.updatedAt));
    }
    for (const article of articles.filter((row) => row.isDemo === false && row.isPublished === true)) {
      entries.push(this.buildSitemapEntry(`${baseUrl}/blog/${encodeURIComponent(article.id)}`, 'monthly', 0.6, article.updatedAt));
    }
    for (const producer of producers.filter((row) => row.status === 'published' && typeof row.slug === 'string' && row.slug)) {
      entries.push(this.buildSitemapEntry(`${baseUrl}/producteurs/${encodeURIComponent(producer.slug)}`, 'monthly', 0.6, producer.updatedAt));
    }
    for (const workshop of workshops.filter((row) => row.status === 'published' && typeof row.slug === 'string' && row.slug)) {
      entries.push(this.buildSitemapEntry(`${baseUrl}/ateliers/${encodeURIComponent(workshop.slug)}`, 'weekly', 0.6, workshop.updatedAt));
    }

    // Un sitemap partiel et trompeur ne doit jamais être servi silencieusement.
    if (entries.length > MAX_SITEMAP_URLS) throw new Error('SEO_TOO_MANY_URLS');
    const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries.join('') + '</urlset>';
    if (Buffer.byteLength(sitemap, 'utf8') > MAX_SITEMAP_BYTES) throw new Error('SEO_SITEMAP_TOO_LARGE');
    logger.info('Sitemap generated', { totalUrls: entries.length });
    return sitemap;
  }

  private buildSitemapEntry(url: string, changefreq: string, priority: number, lastmod?: unknown): string {
    let entry = `  <url>\n    <loc>${xmlText(url)}</loc>\n`;
    if (typeof lastmod === 'string' || lastmod instanceof Date) {
      const date = new Date(lastmod);
      if (!Number.isNaN(date.getTime())) entry += `    <lastmod>${date.toISOString().slice(0, 10)}</lastmod>\n`;
    }
    return entry + `    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>\n`;
  }

  generateRobotsTxt(baseUrl: string | null): string {
    return `User-agent: *
Allow: /

Disallow: /api/
Disallow: /admin
Disallow: /account
Disallow: /panier
Disallow: /paiement
Disallow: /mes-commandes
Disallow: /commande
Disallow: /order-success
Disallow: /order-confirmation
Disallow: /privacy/preferences

${baseUrl ? `Sitemap: ${baseUrl}/sitemap.xml\n` : '# Domaine canonique non configuré : aucun sitemap annoncé.\n'}
Crawl-delay: 1
Request-rate: 30/60
`;
  }

  generateProductSchema(product: SeoProduct, baseUrl: string): Record<string, any> {
    const id = String(product._id ?? product.id ?? '');
    const images = Array.isArray(product.images) ? product.images : [];
    const offer = offerFor(product);
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      ...(images.length ? { image: images } : {}),
      ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
      ...(offer.price !== null ? { offers: {
        '@type': 'Offer',
        url: this.generateProductUrl(id, product.name, baseUrl),
        priceCurrency: 'TND',
        price: String(offer.price),
        ...(offer.inStock === null ? {} : { availability: `https://schema.org/${offer.inStock ? 'InStock' : 'OutOfStock'}` }),
      } } : {}),
      ...(typeof product.rating === 'number' && Number.isFinite(product.rating) && product.rating >= 1 && product.rating <= 5 &&
        typeof product.reviewCount === 'number' && Number.isInteger(product.reviewCount) && product.reviewCount > 0 ? {
          aggregateRating: { '@type': 'AggregateRating', ratingValue: String(product.rating), reviewCount: String(product.reviewCount) },
        } : {}),
      ...(product.sku ? { sku: product.sku } : {}),
      category: product.category,
      inLanguage: 'fr-TN',
      datePublished: product.createdAt,
      dateModified: product.updatedAt,
    };
  }

  generateOrganizationSchema(baseUrl: string): Record<string, any> {
    return {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'ROOT history',
      url: baseUrl,
      logo: `${baseUrl}/images/logo-root-history.png`,
    };
  }

  generateBreadcrumbSchema(items: Array<{ name: string; url: string }>, baseUrl: string): Record<string, any> {
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem', position: index + 1, name: item.name,
        item: item.url.startsWith('https://') ? item.url : `${baseUrl}${item.url}`,
      })),
    };
  }

  generateReviewSchema(productId: string, review: any, baseUrl: string): Record<string, any> {
    return {
      '@context': 'https://schema.org',
      '@type': 'Review',
      itemReviewed: { '@type': 'Product', name: review.productName, url: this.generateProductUrl(productId, '', baseUrl) },
      reviewRating: { '@type': 'Rating', ratingValue: String(review.rating), bestRating: '5', worstRating: '1' },
      author: { '@type': 'Person', name: review.userName },
      reviewBody: review.comment,
      datePublished: review.createdAt,
    };
  }

  generateWebsiteSchema(baseUrl: string): Record<string, any> {
    return { '@context': 'https://schema.org', '@type': 'WebSite', name: 'ROOT history', url: baseUrl };
  }

  generateProductMetaTags(product: SeoProduct, baseUrl: string): Record<string, string> {
    const productUrl = this.generateProductUrl(String(product._id ?? product.id ?? ''), product.name, baseUrl);
    const offer = offerFor(product);
    return {
      title: `${product.name} | ROOT history`,
      description: this.generateMetaDescription(product.description || ''),
      keywords: product.seo?.keywords?.join(', ') || '',
      'og:title': product.name,
      'og:description': this.generateMetaDescription(product.description || ''),
      'og:image': product.images?.[0] || '',
      'og:url': productUrl,
      'og:type': 'product',
      ...(offer.price !== null ? { 'product:price:amount': String(offer.price), 'product:price:currency': 'TND' } : {}),
    };
  }

  getMetaTagsForCollection(collectionName: string, baseUrl: string): Record<string, string> {
    return {
      title: `${collectionName} | ROOT history`,
      description: `Découvrez notre collection ${collectionName.toLowerCase()}.`,
      'og:title': `${collectionName} | ROOT history`,
      'og:url': `${baseUrl}/products`,
      'og:type': 'website',
    };
  }

  async getSeoHealthMetrics(): Promise<{
    totalProducts: number;
    productsWithSeoTags: number;
    productsWithImages: number;
    productsWithoutDescription: number;
    productsWithDescription: number;
    productsWithReviews: number;
    recommendations: string[];
  }> {
    const products = (await this.readRows('products', { isDemo: false }, 'id,is_demo,seo,images,description,review_count'))
      .filter((product) => product.isDemo === false);
    const productsWithSeoTags = products.filter((p) => p.seo?.title && p.seo?.description).length;
    const productsWithImages = products.filter((p) => visibleProductImages(p).images.length > 0).length;
    const productsWithDescription = products.filter((p) => typeof p.description === 'string' && p.description.trim().length > 0).length;
    const productsWithoutDescription = products.filter((p) => !p.description || p.description.length < 50).length;
    const productsWithReviews = products.filter((p) => Number(p.reviewCount) > 0).length;
    const recommendations: string[] = [];
    if (products.length && productsWithSeoTags < products.length * 0.8) recommendations.push('Ajoutez des tags SEO à plus de produits.');
    if (products.length && productsWithImages < products.length * 0.9) recommendations.push('Ajoutez des images aux produits qui en manquent.');
    if (productsWithoutDescription > 0) recommendations.push('Améliorez les descriptions des produits de moins de 50 caractères.');
    return { totalProducts: products.length, productsWithSeoTags, productsWithImages, productsWithoutDescription, productsWithDescription, productsWithReviews, recommendations };
  }

  generateSlug(name: string): string {
    return name.toLowerCase().trim().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').substring(0, 50);
  }

  /** La route publique utilise /product/:id, sans slug supplémentaire. */
  generateProductUrl(productId: string, _productName: string, baseUrl: string): string {
    return `${baseUrl}/product/${encodeURIComponent(productId)}`;
  }

  extractKeywords(name: string, description: string, benefits: string[], category: string): string[] {
    const keywords = new Set<string>([name.toLowerCase(), category.toLowerCase()]);
    for (const benefit of benefits) keywords.add(benefit.toLowerCase());
    for (const word of description.toLowerCase().split(/\s+/)) {
      if (word.length > 3) keywords.add(word.replace(/[^\w-]/g, ''));
    }
    return Array.from(keywords).filter(Boolean).slice(0, 10);
  }

  generateMetaDescription(description: string, maxLength = 160): string {
    if (description.length <= maxLength) return description;
    const truncated = description.substring(0, Math.max(0, maxLength - 3));
    const lastSpace = truncated.lastIndexOf(' ');
    return `${lastSpace > 0 ? truncated.substring(0, lastSpace) : truncated}...`;
  }

  generateOpenGraphTags(product: SeoProduct, baseUrl: string): Record<string, string> {
    const offer = offerFor(product);
    return {
      'og:title': product.name,
      'og:description': this.generateMetaDescription(product.description || ''),
      'og:image': product.images?.[0] || '',
      'og:url': this.generateProductUrl(String(product._id ?? product.id ?? ''), product.name, baseUrl),
      'og:type': 'product',
      'og:site_name': 'ROOT history',
      ...(offer.price !== null ? { 'product:price:amount': String(offer.price), 'product:price:currency': 'TND' } : {}),
    };
  }

  generateTwitterCardTags(product: SeoProduct, _baseUrl: string): Record<string, string> {
    return {
      'twitter:card': 'summary_large_image',
      'twitter:title': product.name,
      'twitter:description': this.generateMetaDescription(product.description || ''),
      'twitter:image': product.images?.[0] || '',
    };
  }
}

export const seoService = new SeoService();
