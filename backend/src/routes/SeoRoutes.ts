import express from 'express';
import {
  generateSitemap,
  generateRobotsTxt,
  getProductSchema,
  getOrganizationSchema,
  getWebsiteSchema,
  getProductMetaTags,
  getBreadcrumbSchema,
  getPopularProductsForSeo,
  getSeoHealth,
} from '../controllers/SeoController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';

const router = express.Router();
// Le diagnostic admin et les erreurs de configuration ne doivent pas être
// enregistrés dans un cache partagé. Les racines sitemap/robots sont gérées à part.
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

/**
 * Public SEO endpoints (no auth required)
 * These are served without authentication for search engines and public access
 */

// GET /sitemap.xml - XML Sitemap for search engines
router.get('/sitemap.xml', asyncHandler(generateSitemap));

// GET /robots.txt - Robots.txt for crawlers
router.get('/robots.txt', asyncHandler(generateRobotsTxt));

/**
 * API endpoints for SEO data
 */

// GET /api/v1/seo/product/:id/schema - Product schema.org
router.get('/product/:id/schema', asyncHandler(getProductSchema));

// GET /api/v1/seo/product/:id/meta - Product meta tags
router.get('/product/:id/meta', asyncHandler(getProductMetaTags));

// GET /api/v1/seo/organization/schema - Organization schema.org
router.get('/organization/schema', asyncHandler(getOrganizationSchema));

// GET /api/v1/seo/website/schema - Website schema.org
router.get('/website/schema', asyncHandler(getWebsiteSchema));

// POST /api/v1/seo/breadcrumb/schema - Breadcrumb schema.org
router.post('/breadcrumb/schema', asyncHandler(getBreadcrumbSchema));

// GET /api/v1/seo/products/popular - Popular products for SEO
router.get('/products/popular', asyncHandler(getPopularProductsForSeo));

// GET /api/v1/seo/health - SEO health check (admin)
router.get('/health', protect, admin, asyncHandler(getSeoHealth));

export default router;
