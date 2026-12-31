import { Request, Response } from 'express';
import { getCanonicalOrigin } from '../config/canonical';
import { selectOne, selectRows } from '../db/supabaseRest';
import { seoService } from '../services/SeoService';
import { AppError, errors } from '../middleware/AsyncHandler';
import { logger } from '../utils/logger';
import { getRouteParam } from '../utils/RouteParams';
import { visibleProductImages } from '../utils/productImages';

const requireCanonicalOrigin = (): string => {
  const origin = getCanonicalOrigin();
  if (!origin) throw new AppError('Domaine canonique non configuré.', 503, 'CANONICAL_ORIGIN_UNAVAILABLE');
  return origin;
};

/** Les fiches de démonstration ne doivent pas être indexées, même par ID direct. */
const getPublicProduct = async (id: string): Promise<any> => {
  const product = await selectOne('products', { id, isDemo: false });
  if (!product || product.isDemo !== false) throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
  return visibleProductImages(product);
};

export const generateSitemap = async (_req: Request, res: Response): Promise<void> => {
  const baseUrl = getCanonicalOrigin();
  if (!baseUrl) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(503).type('text/plain').send('Sitemap indisponible : domaine canonique non configuré.');
    return;
  }
  try {
    const sitemap = await seoService.generateSitemap(baseUrl);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(sitemap);
  } catch (error) {
    logger.error('Failed to generate sitemap', { error });
    res.setHeader('Cache-Control', 'no-store');
    res.status(503).type('text/plain').send('Sitemap temporairement indisponible.');
  }
};

export const generateRobotsTxt = async (_req: Request, res: Response): Promise<void> => {
  const baseUrl = getCanonicalOrigin();
  res.setHeader('Cache-Control', baseUrl ? 'public, max-age=3600' : 'no-store');
  res.type('text/plain').send(seoService.generateRobotsTxt(baseUrl));
};

export const getProductSchema = async (req: Request, res: Response): Promise<void> => {
  const baseUrl = requireCanonicalOrigin();
  const product = await getPublicProduct(getRouteParam(req, 'id'));
  res.json({ success: true, data: seoService.generateProductSchema(product, baseUrl) });
};

export const getOrganizationSchema = async (_req: Request, res: Response): Promise<void> => {
  res.json({ success: true, data: seoService.generateOrganizationSchema(requireCanonicalOrigin()) });
};

export const getWebsiteSchema = async (_req: Request, res: Response): Promise<void> => {
  res.json({ success: true, data: seoService.generateWebsiteSchema(requireCanonicalOrigin()) });
};

export const getProductMetaTags = async (req: Request, res: Response): Promise<void> => {
  const baseUrl = requireCanonicalOrigin();
  const id = getRouteParam(req, 'id');
  const product = await getPublicProduct(id);
  res.json({
    success: true,
    data: {
      title: `${product.name} | ROOT history`,
      description: seoService.generateMetaDescription(product.description || ''),
      keywords: seoService.extractKeywords(product.name || '', product.description || '', product.benefits || [], product.category || ''),
      canonical: seoService.generateProductUrl(id, product.name, baseUrl),
      openGraph: seoService.generateOpenGraphTags(product, baseUrl),
      twitterCard: seoService.generateTwitterCardTags(product, baseUrl),
      schema: seoService.generateProductSchema(product, baseUrl),
    },
  });
};

export const getBreadcrumbSchema = async (req: Request, res: Response): Promise<void> => {
  const { items } = req.body || {};
  if (!Array.isArray(items) || items.length > 50 || items.some((item) =>
    !item || typeof item.name !== 'string' || typeof item.url !== 'string' ||
    !item.url.startsWith('/') || item.url.startsWith('//') || /[\\\s]/.test(item.url))) {
    throw errors.badRequest('Items must be an array of local paths', 'INVALID_ITEMS');
  }
  res.json({ success: true, data: seoService.generateBreadcrumbSchema(items, requireCanonicalOrigin()) });
};

export const getPopularProductsForSeo = async (req: Request, res: Response): Promise<void> => {
  const baseUrl = requireCanonicalOrigin();
  const parsedLimit = Number(req.query.limit);
  const limit = Number.isFinite(parsedLimit) && parsedLimit >= 1 ? Math.min(Math.floor(parsedLimit), 100) : 20;
  const products = await selectRows('products', {
    filters: { isDemo: false },
    select: 'id,name,rating,review_count,count_in_stock,category,price,is_demo',
    order: 'rating.desc,review_count.desc,id.asc',
    limit,
  });
  const data = products.filter((product) => product.isDemo === false).map((product) => ({
    ...product,
    url: seoService.generateProductUrl(product.id, product.name, baseUrl),
    slug: seoService.generateSlug(product.name),
  }));
  res.json({ success: true, data, count: data.length });
};

export const getSeoHealth = async (_req: Request, res: Response): Promise<void> => {
  const metrics = await seoService.getSeoHealthMetrics();
  const baseUrl = getCanonicalOrigin();
  const percentage = (count: number) => metrics.totalProducts > 0 ? Math.round((count / metrics.totalProducts) * 100) : 0;
  res.json({
    success: true,
    data: {
      ...metrics,
      imageCompleteness: percentage(metrics.productsWithImages),
      descriptionCompleteness: percentage(metrics.productsWithDescription),
      reviewCompleteness: percentage(metrics.productsWithReviews),
      sitemapUrl: baseUrl ? `${baseUrl}/sitemap.xml` : null,
      robotsUrl: baseUrl ? `${baseUrl}/robots.txt` : null,
    },
  });
};
