import { Request, Response } from 'express';
import ProductModel from '../models/ProductModel';
import { seoService } from '../services/SeoService';
import { errors } from '../middleware/AsyncHandler';
import { logger } from '../utils/logger';
import { getRouteParam } from '../utils/RouteParams';

/**
 * GET /sitemap.xml - Générer le sitemap XML
 */
export const generateSitemap = async (req: Request, res: Response): Promise<void> => {
  try {
    const baseUrl = process.env.FRONTEND_URL || 'https://rootproducts.tn';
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
    const baseUrl = process.env.FRONTEND_URL || 'https://rootproducts.tn';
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

  const product = await ProductModel.findById(id).lean();
  if (!product) {
    throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
  }

  const baseUrl = process.env.FRONTEND_URL || 'https://rootproducts.tn';
  const schema = seoService.generateProductSchema(product as any, baseUrl);

  res.json({
    success: true,
    data: schema,
  });
};

/**
 * GET /api/v1/seo/organization/schema - Obtenir le schema.org pour l'organisation
 */
export const getOrganizationSchema = async (req: Request, res: Response): Promise<void> => {
  const baseUrl = process.env.FRONTEND_URL || 'https://rootproducts.tn';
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
  const baseUrl = process.env.FRONTEND_URL || 'https://rootproducts.tn';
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

  const product = await ProductModel.findById(id).lean();
  if (!product) {
    throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
  }

  const baseUrl = process.env.FRONTEND_URL || 'https://rootproducts.tn';

  const metaTags = {
    title: `${product.name} | Root Products`,
    description: seoService.generateMetaDescription(product.description),
    keywords: seoService.extractKeywords(
      product.name,
      product.description,
      product.benefits || [],
      product.category
    ),
    canonical: seoService.generateProductUrl(id, product.name, baseUrl),
    openGraph: seoService.generateOpenGraphTags(product as any, baseUrl),
    twitterCard: seoService.generateTwitterCardTags(product as any, baseUrl),
    schema: seoService.generateProductSchema(product as any, baseUrl),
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

  const baseUrl = process.env.FRONTEND_URL || 'https://rootproducts.tn';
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

  const products = await ProductModel.find()
    .select('_id name rating reviewCount countInStock category price')
    .sort({ rating: -1, reviewCount: -1 })
    .limit(limit)
    .lean();

  const baseUrl = process.env.FRONTEND_URL || 'https://rootproducts.tn';

  const productsWithUrls = products.map(p => ({
    ...p,
    url: seoService.generateProductUrl(p._id.toString(), p.name, baseUrl),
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
    const [totalProducts, withImages, withDescription, withReviews] = await Promise.all([
      ProductModel.countDocuments(),
      ProductModel.countDocuments({ images: { $exists: true, $ne: [] } }),
      ProductModel.countDocuments({ description: { $exists: true, $ne: '' } }),
      ProductModel.countDocuments({ reviewCount: { $gt: 0 } }),
    ]);

    const health = {
      totalProducts,
      productsWithImages: withImages,
      productsWithDescription: withDescription,
      productsWithReviews: withReviews,
      imageCompleteness: totalProducts > 0 ? Math.round((withImages / totalProducts) * 100) : 0,
      descriptionCompleteness: totalProducts > 0 ? Math.round((withDescription / totalProducts) * 100) : 0,
      reviewCompleteness: totalProducts > 0 ? Math.round((withReviews / totalProducts) * 100) : 0,
      sitemapUrl: `${process.env.FRONTEND_URL || 'https://rootproducts.tn'}/sitemap.xml`,
      robotsUrl: `${process.env.FRONTEND_URL || 'https://rootproducts.tn'}/robots.txt`,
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
