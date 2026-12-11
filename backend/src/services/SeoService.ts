import { selectRows } from '../db/supabaseRest';
import { BRAND_NAME } from '../config/brand';
import { logger } from '../utils/logger';

/**
 * SEO Service - Sitemap, Schema.org, Meta tags generation.
 *
 * Les données proviennent de Supabase (PostgREST) : c'est la seule base
 * réellement branchée en production. L'ancienne version interrogeait
 * Mongoose, jamais connecté, ce qui faisait renvoyer 500 à `/sitemap.xml`
 * et `/robots.txt` pour tous les moteurs de recherche.
 */

/** Produit tel qu'exposé par l'API (champs camelCase, `_id` = `id`). */
export interface SeoProduct {
  _id?: string;
  id?: string;
  /** P1-22 : slug d'URL renseigné en base (peut être absent). */
  slug?: string | null;
  name: string;
  description: string;
  category: string;
  price?: number | string | null;
  countInStock?: number | null;
  images?: string[] | null;
  brand?: string | null;
  rating?: number | string | null;
  reviewCount?: number | string | null;
  count_in_stock?: number | null;
  review_count?: number | null;
  createdAt?: string | Date | null;
  updatedAt?: string | Date | null;
  seo?: { title?: string; description?: string; keywords?: string[] };
  [key: string]: any;
}

const productId = (product: SeoProduct): string => String(product._id || product.id || '');

const stockOf = (product: SeoProduct): number => {
  const raw = product.countInStock ?? product.count_in_stock ?? 0;
  return Number.isFinite(Number(raw)) ? Number(raw) : 0;
};

const reviewCountOf = (product: SeoProduct): number => {
  const raw = product.reviewCount ?? product.review_count ?? 0;
  return Number.isFinite(Number(raw)) ? Number(raw) : 0;
};

const firstImage = (product: SeoProduct): string => {
  const images = Array.isArray(product.images) ? product.images.filter(Boolean) : [];
  return images[0] || '';
};

/** Le catalogue public ne contient jamais les produits de démonstration. */
const publicProducts = async (select?: string): Promise<SeoProduct[]> => {
  const rows = await selectRows<SeoProduct>('products', {
    filters: { isDemo: false },
    select,
    limit: 1000,
    order: 'created_at.desc',
  });
  return rows.filter((row) => row.isDemo !== true);
};

export class SeoService {
  /**
   * Slug d'URL des articles, par identifiant. Renvoie une table vide tant que
   * la migration `202612060005` n'est pas appliquée (colonne `slug` absente) :
   * le sitemap retombe alors sur les identifiants, sans erreur 500.
   */
  private async blogSlugs(ids: string[]): Promise<Map<string, string>> {
    const slugs = new Map<string, string>();
    if (ids.length === 0) return slugs;
    try {
      const rows = await selectRows<Record<string, any>>('blog_posts', {
        filters: { isPublished: true, isDemo: false },
        select: 'id,slug',
        limit: 1000,
      });
      for (const row of rows) {
        const id = String(row.id || '');
        const slug = typeof row.slug === 'string' ? row.slug.trim() : '';
        if (id && slug) slugs.set(id, slug);
      }
    } catch (error) {
      logger.warn('Sitemap: colonne blog_posts.slug indisponible', { error });
    }
    return slugs;
  }

  /**
   * Générer le sitemap XML pour tous les produits et articles publiés.
   */
  async generateSitemap(baseUrl: string): Promise<string> {
    try {
      const products = await publicProducts('id,slug,name,updated_at');
      // `slug` n'existe qu'après la migration 202612060005 : on tolère son
      // absence pour que le sitemap continue d'être servi avant déploiement.
      const articles = (await selectRows<Record<string, any>>('blog_posts', {
        filters: { isPublished: true, isDemo: false },
        select: 'id,updated_at',
        limit: 1000,
      })).filter((article) => article.isDemo !== true);
      const articleSlugs = await this.blogSlugs(
        articles.map((article) => String(article.id || '')),
      );

      // Pages statiques réellement servies par le routeur du frontend.
      const staticPages = [
        { url: '/', changefreq: 'daily', priority: 1.0 },
        { url: '/products', changefreq: 'daily', priority: 0.9 },
        { url: '/carte', changefreq: 'weekly', priority: 0.7 },
        { url: '/producteurs', changefreq: 'weekly', priority: 0.7 },
        { url: '/ateliers', changefreq: 'weekly', priority: 0.7 },
        { url: '/blog', changefreq: 'weekly', priority: 0.7 },
        { url: '/about', changefreq: 'monthly', priority: 0.6 },
        { url: '/contact', changefreq: 'monthly', priority: 0.6 },
        { url: '/plan-du-site', changefreq: 'monthly', priority: 0.3 },
      ];

      let sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n';
      sitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

      for (const page of staticPages) {
        sitemap += this.buildSitemapEntry(`${baseUrl}${page.url}`, page.changefreq, page.priority);
      }

      for (const product of products) {
        const id = productId(product);
        if (!id) continue;
        // P1-22 : URL lisible dès qu'un slug existe, identifiant sinon.
        const key = product.slug?.trim() || id;
        sitemap += this.buildSitemapEntry(
          `${baseUrl}/product/${encodeURIComponent(key)}`,
          'weekly',
          0.8,
          product.updatedAt ? new Date(product.updatedAt) : undefined
        );
      }

      for (const article of articles) {
        const id = String(article.id || article._id || '');
        if (!id) continue;
        const key = articleSlugs.get(id) || id;
        sitemap += this.buildSitemapEntry(
          `${baseUrl}/blog/${encodeURIComponent(key)}`,
          'monthly',
          0.6,
          article.updatedAt ? new Date(article.updatedAt) : undefined
        );
      }

      sitemap += '</urlset>\n';

      logger.info('Sitemap generated', {
        staticPages: staticPages.length,
        productPages: products.length,
        articlePages: articles.length,
      });

      return sitemap;
    } catch (error) {
      logger.error('Failed to generate sitemap', { error });
      throw error;
    }
  }
  /**
   * Construire une entrée sitemap
   */
  private buildSitemapEntry(
    url: string,
    changefreq: string,
    priority: number,
    lastmod?: Date
  ): string {
    const safeUrl = url.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let entry = `  <url>\n    <loc>${safeUrl}</loc>\n`;
    if (lastmod) {
      entry += `    <lastmod>${lastmod.toISOString().split('T')[0]}</lastmod>\n`;
    }
    entry += `    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>\n`;
    return entry;
  }

  /**
   * Générer le robots.txt
   */
  generateRobotsTxt(baseUrl: string): string {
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
Disallow: /privacy/preferences

Sitemap: ${baseUrl}/sitemap.xml

# Crawl-delay (seconds)
Crawl-delay: 1

# Request-rate
Request-rate: 30/60

# Boutique ROOT history
`;
  }

  /**
   * Générer les données Schema.org pour un produit
   */
  generateProductSchema(product: SeoProduct, baseUrl: string): Record<string, any> {
    const productUrl = this.generateProductUrl(productId(product), product.name, baseUrl);

    return {
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      image: firstImage(product) || `${baseUrl}/placeholder.jpg`,
      brand: {
        '@type': 'Brand',
        name: product.brand || BRAND_NAME,
      },
      offers: {
        '@type': 'Offer',
        url: productUrl,
        priceCurrency: 'TND',
        price: product.price?.toString() || '0',
        availability: 'https://schema.org/' + (stockOf(product) > 0 ? 'InStock' : 'OutOfStock'),
        seller: {
          '@type': 'Organization',
          name: BRAND_NAME,
          url: baseUrl,
        },
      },
      aggregateRating: reviewCountOf(product) > 0 ? {
        '@type': 'AggregateRating',
        ratingValue: String(product.rating ?? '0'),
        reviewCount: String(reviewCountOf(product)),
      } : undefined,
      sku: product.sku || `RP-${productId(product)}`,
      category: product.category,
      inLanguage: 'fr-TN',
      datePublished: (product as any).createdAt,
      dateModified: (product as any).updatedAt,
    };
  }

  /**
   * Générer les données Schema.org pour l'organisation
   */
  generateOrganizationSchema(baseUrl: string): Record<string, any> {
    return {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: BRAND_NAME,
      url: baseUrl,
      logo: `${baseUrl}/images/logo.png`,
    };
  }

  /**
   * Générer les données Schema.org pour le breadcrumb
   */
  generateBreadcrumbSchema(
    items: Array<{ name: string; url: string }>,
    baseUrl: string
  ): Record<string, any> {
    const breadcrumbItems = items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${baseUrl}${item.url}`,
    }));

    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    };
  }

  /**
   * Générer les données Schema.org pour l'avis produit
   */
  generateReviewSchema(
    productId: string,
    review: any,
    baseUrl: string
  ): Record<string, any> {
    return {
      '@context': 'https://schema.org/',
      '@type': 'Review',
      itemReviewed: {
        '@type': 'Product',
        name: review.productName,
        url: `${baseUrl}/products/${productId}`,
      },
      reviewRating: {
        '@type': 'Rating',
        ratingValue: review.rating.toString(),
        bestRating: '5',
        worstRating: '1',
      },
      author: {
        '@type': 'Person',
        name: review.userName,
      },
      reviewBody: review.comment,
      datePublished: review.createdAt,
    };
  }

  /**
   * Générer les données Schema.org pour l'en-tête du site
   */
  generateWebsiteSchema(baseUrl: string): Record<string, any> {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: BRAND_NAME,
      url: baseUrl,
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${baseUrl}/products?search={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    };
  }

  /**
   * Générer les meta tags pour un produit
   */
  generateProductMetaTags(product: SeoProduct, baseUrl: string): Record<string, string> {
    const description = String(product.description || '');
    const productUrl = this.generateProductUrl(productId(product), product.name, baseUrl);

    return {
      title: `${product.name} - ${BRAND_NAME}`,
      // Une description vide ne doit pas produire `""` : on retombe sur le SEO.
      description: this.generateMetaDescription(description || product.seo?.description || ''),
      keywords: product.seo?.keywords?.join(', ') || '',
      'og:title': product.name,
      'og:description': this.generateMetaDescription(description),
      'og:image': firstImage(product),
      'og:url': productUrl,
      'og:type': 'product',
      'product:price:amount': String(product.price ?? '0'),
      'product:price:currency': 'TND',
    };
  }

  /**
   * Obtenir les meta tags pour une collection
   */
  getMetaTagsForCollection(collectionName: string, baseUrl: string): Record<string, string> {
    return {
      title: `${collectionName} - ${BRAND_NAME}`,
      description: `Découvrez notre collection de ${collectionName.toLowerCase()}. Produits biologiques naturels de Tunisie.`,
      keywords: `${collectionName}, produits naturels, biologiques, Tunisie`,
      'og:title': `${collectionName} - ${BRAND_NAME}`,
      'og:url': `${baseUrl}/products?category=${collectionName}`,
      'og:type': 'website',
    };
  }

  /**
   * Obtenir les métriques de santé SEO
   */
  async getSeoHealthMetrics(): Promise<{
    totalProducts: number;
    productsWithSeoTags: number;
    productsWithImages: number;
    productsWithoutDescription: number;
    recommendations: string[];
  }> {
    const products = await publicProducts('id,name,description,seo,images');

    const productsWithSeoTags = products.filter((p) => Boolean(p.seo?.title && p.seo?.description)).length;
    const productsWithImages = products.filter((p) => (p.images || []).length > 0).length;
    const productsWithoutDescription = products.filter((p) => !p.description || p.description.length < 50).length;

    const recommendations: string[] = [];
    if (products.length > 0 && productsWithSeoTags < products.length * 0.8) {
      recommendations.push('Ajoutez des tags SEO à plus de produits (meta title, description)');
    }
    if (products.length > 0 && productsWithImages < products.length * 0.9) {
      recommendations.push('Ajoutez des images à tous les produits');
    }
    if (productsWithoutDescription > 0) {
      recommendations.push('Améliorez les descriptions des produits (minimum 50 caractères)');
    }

    return {
      totalProducts: products.length,
      productsWithSeoTags,
      productsWithImages,
      productsWithoutDescription,
      recommendations,
    };
  }

  /**
   * Générer un slug à partir du nom
   */
  generateSlug(name: string): string {
    return String(name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      // Apostrophes typographiques et droites : « d'olive » -> « d-olive » et
      // non « dolive », qui donne un mot-clé illisible aux moteurs.
      .replace(/['’`]/g, '-')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 50)
      .replace(/-$/, '');
  }

  /**
   * Générer une URL SEO-friendly pour un produit
   */
  /**
   * URL publique d'une fiche produit. Le routeur du frontend expose
   * `/product/:id` : les anciennes URL `/products/:id/:slug` renvoyaient 404
   * et polluaient le sitemap.
   */
  generateProductUrl(id: string, _productName: string, baseUrl: string): string {
    return `${baseUrl}/product/${encodeURIComponent(id)}`;
  }

  /**
   * Extraire les mots-clés du contenu
   */
  extractKeywords(
    name: string,
    description: string,
    benefits: string[],
    category: string
  ): string[] {
    const keywords = new Set<string>();

    // Ajouter le nom
    keywords.add(name.toLowerCase());

    // Ajouter le catégorie
    keywords.add(category.toLowerCase());

    // Ajouter les bienfaits
    for (const benefit of benefits) {
      keywords.add(benefit.toLowerCase());
    }

    // Extraire les mots-clés du description (mots > 3 caractères)
    const words = description.toLowerCase().split(/\s+/);
    for (const word of words) {
      if (word.length > 3) {
        keywords.add(word.replace(/[^\w-]/g, ''));
      }
    }

    // Retourner max 10 mots-clés
    return Array.from(keywords)
      .filter(k => k.length > 0)
      .slice(0, 10);
  }

  /**
   * Générer la meta description
   */
  generateMetaDescription(description: string, maxLength: number = 160): string {
    if (description.length <= maxLength) {
      return description;
    }

    const truncated = description.substring(0, maxLength - 3);
    return truncated.substring(0, truncated.lastIndexOf(' ')) + '...';
  }

  /**
   * Générer les Open Graph tags
   */
  generateOpenGraphTags(product: SeoProduct, baseUrl: string): Record<string, string> {
    const productUrl = this.generateProductUrl(productId(product), product.name, baseUrl);

    return {
      'og:title': product.name,
      'og:description': this.generateMetaDescription(String(product.description || '')),
      'og:image': firstImage(product) || `${baseUrl}/placeholder.jpg`,
      'og:url': productUrl,
      'og:type': 'product',
      'og:site_name': BRAND_NAME,
      'product:price:amount': String(product.price ?? '0'),
      'product:price:currency': 'TND',
    };
  }

  /**
   * Générer les Twitter Card tags
   */
  generateTwitterCardTags(product: SeoProduct, baseUrl: string): Record<string, string> {
    return {
      'twitter:card': 'summary_large_image',
      'twitter:title': product.name,
      'twitter:description': this.generateMetaDescription(String(product.description || '')),
      'twitter:image': firstImage(product) || `${baseUrl}/placeholder.jpg`,
      'twitter:site': '@rootproducts',
      'twitter:creator': '@rootproducts',
    };
  }
}

export const seoService = new SeoService();
