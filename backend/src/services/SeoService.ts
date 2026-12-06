import ProductModel from '../models/ProductModel';
import { logger } from '../utils/logger';
import { IProduct } from '../models/ProductModel';
import BlogModel from '../models/BlogModel';

/**
 * SEO Service - Sitemap, Schema.org, Meta tags generation
 */

export class SeoService {
  /**
   * Générer le sitemap XML pour tous les produits
   */
  async generateSitemap(baseUrl: string): Promise<string> {
    try {
      const products = await ProductModel.find()
        .select('_id name createdAt updatedAt')
        .lean();
      const articles = await BlogModel.find().select('_id title updatedAt').lean();

      // Static pages
      const staticPages = [
        { url: '/', changefreq: 'daily', priority: 1.0 },
        { url: '/products', changefreq: 'daily', priority: 0.9 },
        { url: '/about', changefreq: 'monthly', priority: 0.7 },
        { url: '/contact', changefreq: 'monthly', priority: 0.7 },
        { url: '/blog', changefreq: 'weekly', priority: 0.7 },
        { url: '/faq', changefreq: 'monthly', priority: 0.6 },
        { url: '/livraison-retours', changefreq: 'monthly', priority: 0.5 },
        { url: '/legal', changefreq: 'yearly', priority: 0.3 },
        { url: '/privacy', changefreq: 'yearly', priority: 0.3 },
        { url: '/terms', changefreq: 'yearly', priority: 0.3 },
        { url: '/plan-du-site', changefreq: 'monthly', priority: 0.3 },
      ];

      let sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n';
      sitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

      // Add static pages
      for (const page of staticPages) {
        sitemap += this.buildSitemapEntry(
          `${baseUrl}${page.url}`,
          page.changefreq,
          page.priority
        );
      }

      // Add product pages
      for (const product of products) {
        const slug = this.generateSlug(product.name);
        sitemap += this.buildSitemapEntry(
          `${baseUrl}/product/${product._id}`,
          'weekly',
          0.8,
          (product as any).updatedAt
        );
      }

      for (const article of articles) {
        sitemap += this.buildSitemapEntry(
          `${baseUrl}/blog/${article._id}`,
          'monthly',
          0.6,
          (article as any).updatedAt
        );
      }

      sitemap += '</urlset>';

      logger.info('Sitemap generated', {
        staticPages: staticPages.length,
        productPages: products.length,
        articlePages: articles.length,
        totalUrls: staticPages.length + products.length + articles.length,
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
  generateProductSchema(product: IProduct, baseUrl: string): Record<string, any> {
    const slug = this.generateSlug(product.name);
    const productUrl = `${baseUrl}/products/${product._id}/${slug}`;

    return {
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      image: product.images[0] || `${baseUrl}/placeholder.jpg`,
      brand: {
        '@type': 'Brand',
        name: product.brand || 'Root Products',
      },
      offers: {
        '@type': 'Offer',
        url: productUrl,
        priceCurrency: 'TND',
        price: product.price?.toString() || '0',
        availability: 'https://schema.org/' +
          ((product.countInStock || 0) > 0 ? 'InStock' : 'OutOfStock'),
        seller: {
          '@type': 'Organization',
          name: 'Root Products',
          url: baseUrl,
        },
      },
      aggregateRating: product.reviewCount > 0 ? {
        '@type': 'AggregateRating',
        ratingValue: product.rating?.toString() || '0',
        reviewCount: product.reviewCount?.toString() || '0',
      } : undefined,
      sku: `RP-${product._id}`,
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
      name: 'ROOT history',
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
      name: 'Root Products',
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
  generateProductMetaTags(product: IProduct, baseUrl: string): Record<string, string> {
    const slug = this.generateSlug(product.name);
    const productUrl = this.generateProductUrl(product._id.toString(), product.name, baseUrl);
    
    return {
      title: `${product.name} - Root Products`,
      description: product.description.substring(0, 160) || product.seo?.description || '',
      keywords: product.seo?.keywords?.join(', ') || '',
      'og:title': product.name,
      'og:description': product.description.substring(0, 160),
      'og:image': product.images[0] || '',
      'og:url': productUrl,
      'og:type': 'product',
      'product:price:amount': product.price?.toString() || '0',
      'product:price:currency': 'TND',
    };
  }

  /**
   * Obtenir les meta tags pour une collection
   */
  getMetaTagsForCollection(collectionName: string, baseUrl: string): Record<string, string> {
    return {
      title: `${collectionName} - Root Products`,
      description: `Découvrez notre collection de ${collectionName.toLowerCase()}. Produits biologiques naturels de Tunisie.`,
      keywords: `${collectionName}, produits naturels, biologiques, Tunisie`,
      'og:title': `${collectionName} - Root Products`,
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
    const products = await ProductModel.find().lean();
    
    const productsWithSeoTags = products.filter(p => p.seo?.title && p.seo?.description).length;
    const productsWithImages = products.filter(p => p.images && p.images.length > 0).length;
    const productsWithoutDescription = products.filter(p => !p.description || p.description.length < 50).length;
    
    const recommendations: string[] = [];
    if (productsWithSeoTags < products.length * 0.8) {
      recommendations.push('Ajoutez des tags SEO à plus de produits (meta title, description)');
    }
    if (productsWithImages < products.length * 0.9) {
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
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .substring(0, 50);
  }

  /**
   * Générer une URL SEO-friendly pour un produit
   */
  generateProductUrl(productId: string, productName: string, baseUrl: string): string {
    const slug = this.generateSlug(productName);
    return `${baseUrl}/products/${productId}/${slug}`;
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
  generateOpenGraphTags(product: IProduct, baseUrl: string): Record<string, string> {
    const slug = this.generateSlug(product.name);
    const productUrl = this.generateProductUrl(product._id.toString(), product.name, baseUrl);

    return {
      'og:title': product.name,
      'og:description': this.generateMetaDescription(product.description),
      'og:image': product.images[0] || `${baseUrl}/placeholder.jpg`,
      'og:url': productUrl,
      'og:type': 'product',
      'og:site_name': 'Root Products',
      'product:price:amount': product.price?.toString() || '0',
      'product:price:currency': 'TND',
    };
  }

  /**
   * Générer les Twitter Card tags
   */
  generateTwitterCardTags(product: IProduct, baseUrl: string): Record<string, string> {
    return {
      'twitter:card': 'summary_large_image',
      'twitter:title': product.name,
      'twitter:description': this.generateMetaDescription(product.description),
      'twitter:image': product.images[0] || `${baseUrl}/placeholder.jpg`,
      'twitter:site': '@rootproducts',
      'twitter:creator': '@rootproducts',
    };
  }
}

export const seoService = new SeoService();
