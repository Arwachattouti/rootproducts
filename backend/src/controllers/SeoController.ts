import { Request, Response } from 'express';
import { selectOne, selectRows } from '../db/supabaseRest';
import { seoService, type SeoProduct } from '../services/SeoService';
import { errors } from '../middleware/AsyncHandler';
import { logger } from '../utils/logger';
import { getRouteParam } from '../utils/RouteParams';
import { BRAND_NAME } from '../config/brand';

const baseUrlOf = (): string => (process.env.FRONTEND_URL || 'https://rootproducts.tn').replace(/\/$/, '');

const reviewCount = (product: SeoProduct): number => {
  const raw = product.reviewCount ?? product.review_count ?? 0;
  return Number.isFinite(Number(raw)) ? Number(raw) : 0;
};

/** Produit public (jamais un produit de démonstration) ou `null`. */
/**
 * P1-22 : ces points d'entrée SEO acceptent le slug comme l'identifiant, pour
 * suivre la même adresse que la fiche produit publique.
 */
const findProduct = async (key: string): Promise<SeoProduct | null> => {
  if (!key) return null;
  const decoded = decodeURIComponent(key);
  const bySlug = await selectOne<SeoProduct>('products', { slug: decoded });
  const product = bySlug || (await selectOne<SeoProduct>('products', { id: decoded }));
  if (!product || product.isDemo === true) return null;
  return product;
};

/**
 * GET /sitemap.xml - Générer le sitemap XML
 */
export const generateSitemap = async (req: Request, res: Response): Promise<void> => {
  try {
    const baseUrl = baseUrlOf();
    const sitemap = await seoService.generateSitemap(baseUrl);

    res.setHeader('Content-Type', 'application/xml');
    res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache 24h
    res.send(sitemap);

    logger.info('Sitemap served', {
      size: sitemap.length,
      timestamp: new Date(),
    });
  } catch (error) {
    logger.error('Failed to generate sitemap', { error });
    res.status(500).send('Error generating sitemap');
  }
};

/**
 * GET /robots.txt - Retourner le robots.txt
 */
export const generateRobotsTxt = async (req: Request, res: Response): Promise<void> => {
  try {
    const baseUrl = baseUrlOf();
    const robotsTxt = seoService.generateRobotsTxt(baseUrl);

    res.setHeader('Content-Type', 'text/plain');
    res.setHeader('Cache-Control', 'public, max-age=604800'); // Cache 7 days
    res.send(robotsTxt);

    logger.info('Robots.txt served');
  } catch (error) {
    logger.error('Failed to generate robots.txt', { error });
    res.status(500).send('Error generating robots.txt');
  }
};

/**
 * GET /api/v1/seo/product/:id/schema - Obtenir le schema.org pour un produit
 */
export const getProductSchema = async (req: Request, res: Response): Promise<void> => {
  const id = getRouteParam(req, 'id');

  const product = await findProduct(id);
  if (!product) {
    throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
  }

  const baseUrl = baseUrlOf();
  const schema = seoService.generateProductSchema(product, baseUrl);

  res.json({
    success: true,
    data: schema,
  });
};

/**
 * GET /api/v1/seo/organization/schema - Obtenir le schema.org pour l'organisation
 */
export const getOrganizationSchema = async (req: Request, res: Response): Promise<void> => {
  const baseUrl = baseUrlOf();
  const schema = seoService.generateOrganizationSchema(baseUrl);

  res.json({
    success: true,
    data: schema,
  });
};

/**
 * GET /api/v1/seo/website/schema - Obtenir le schema.org pour le site
 */
export const getWebsiteSchema = async (req: Request, res: Response): Promise<void> => {
  const baseUrl = baseUrlOf();
  const schema = seoService.generateWebsiteSchema(baseUrl);

  res.json({
    success: true,
    data: schema,
  });
};

/**
 * GET /api/v1/seo/product/:id/meta - Obtenir les meta tags pour un produit
 */
export const getProductMetaTags = async (req: Request, res: Response): Promise<void> => {
  const id = getRouteParam(req, 'id');

  const product = await findProduct(id);
  if (!product) {
    throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
  }

  const baseUrl = baseUrlOf();
  const description = String(product.description || '');

  const metaTags = {
    title: `${product.name} | ${BRAND_NAME}`,
    description: seoService.generateMetaDescription(description),
    keywords: seoService.extractKeywords(
      product.name,
      description,
      Array.isArray(product.benefits) ? product.benefits : [],
      product.category || ''
    ),
    canonical: seoService.generateProductUrl(id, product.name, baseUrl),
    openGraph: seoService.generateOpenGraphTags(product, baseUrl),
    twitterCard: seoService.generateTwitterCardTags(product, baseUrl),
    schema: seoService.generateProductSchema(product, baseUrl),
  };

  res.json({
    success: true,
    data: metaTags,
  });
};

/**
 * GET /api/v1/seo/breadcrumb/schema - Obtenir le schema breadcrumb
 */
export const getBreadcrumbSchema = async (req: Request, res: Response): Promise<void> => {
  const { items } = req.body;

  if (!Array.isArray(items)) {
    throw errors.badRequest(
      'Items must be an array',
      'INVALID_ITEMS'
    );
  }

  const baseUrl = baseUrlOf();
  const schema = seoService.generateBreadcrumbSchema(items, baseUrl);

  res.json({
    success: true,
    data: schema,
  });
};

/**
 * GET /api/v1/seo/products/popular - Produits populaires pour SEO
 */
export const getPopularProductsForSeo = async (req: Request, res: Response): Promise<void> => {
  const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);

  // Tri en mémoire : PostgREST ne garantit pas l'ordre sur deux colonnes
  // dérivées, et le catalogue public reste de taille modeste.
  const products = (await selectRows<SeoProduct>('products', {
    filters: { isDemo: false },
    select: 'id,name,rating,review_count,count_in_stock,category,price',
    limit: 1000,
  }))
    .filter((product) => product.isDemo !== true)
    .sort((a, b) => Number(b.rating ?? 0) - Number(a.rating ?? 0) || reviewCount(b) - reviewCount(a))
    .slice(0, limit);

  const baseUrl = baseUrlOf();

  const productsWithUrls = products.map((p) => ({
    ...p,
    url: seoService.generateProductUrl(String(p.id || p._id || ''), p.name, baseUrl),
    slug: seoService.generateSlug(p.name),
  }));

  res.json({
    success: true,
    data: productsWithUrls,
    count: productsWithUrls.length,
  });
};

/**
 * GET /api/v1/seo/health - Vérifier la santé SEO du site
 */
export const getSeoHealth = async (req: Request, res: Response): Promise<void> => {
  try {
    const products = await selectRows<SeoProduct>('products', {
      filters: { isDemo: false },
      select: 'id,images,description,review_count',
      limit: 1000,
    });
    const totalProducts = products.length;
    const withImages = products.filter((p) => (p.images || []).length > 0).length;
    const withDescription = products.filter((p) => Boolean(p.description && p.description.length > 0)).length;
    const withReviews = products.filter((p) => reviewCount(p) > 0).length;

    const health = {
      totalProducts,
      productsWithImages: withImages,
      productsWithDescription: withDescription,
      productsWithReviews: withReviews,
      imageCompleteness: totalProducts > 0 ? Math.round((withImages / totalProducts) * 100) : 0,
      descriptionCompleteness: totalProducts > 0 ? Math.round((withDescription / totalProducts) * 100) : 0,
      reviewCompleteness: totalProducts > 0 ? Math.round((withReviews / totalProducts) * 100) : 0,
      sitemapUrl: `${baseUrlOf()}/sitemap.xml`,
      robotsUrl: `${baseUrlOf()}/robots.txt`,
      recommendations: [] as string[],
    };

    // Ajouter des recommandations
    if (health.imageCompleteness < 80) {
      health.recommendations.push(
        `${100 - health.imageCompleteness}% des produits manquent des images`
      );
    }
    if (health.descriptionCompleteness < 90) {
      health.recommendations.push(
        `${100 - health.descriptionCompleteness}% des produits manquent des descriptions`
      );
    }
    if (health.reviewCompleteness < 50) {
      health.recommendations.push(
        'Encourager les avis clients pour améliorer le SEO'
      );
    }

    res.json({
      success: true,
      data: health,
    });
  } catch (error) {
    logger.error('Failed to get SEO health', { error });
    throw error;
  }
};
