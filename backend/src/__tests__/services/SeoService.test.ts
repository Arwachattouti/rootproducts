/**
 * SeoService Unit Tests
 */

import { SeoService } from '../../services/SeoService';
import ProductModel from '../../models/ProductModel';

jest.mock('../../models/ProductModel');

describe('SeoService', () => {
  let seoService: SeoService;
  const baseUrl = 'https://rootproducts.tn';

  beforeEach(() => {
    seoService = new SeoService();
    jest.clearAllMocks();
  });

  describe('generateSitemap', () => {
    it('should generate sitemap with static pages and products', async () => {
      const mockProducts = [
        {
          _id: 'prod-1',
          name: 'Product 1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          _id: 'prod-2',
          name: 'Product 2',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      (ProductModel.find as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue(mockProducts),
        }),
      });

      const sitemap = await seoService.generateSitemap(baseUrl);

      expect(sitemap).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(sitemap).toContain('urlset');
      expect(sitemap).toContain('https://rootproducts.tn/');
      expect(sitemap).toContain('https://rootproducts.tn/products');
      expect(sitemap).toContain('prod-1');
      expect(sitemap).toContain('prod-2');
    });

    it('should include priority and changefreq tags', async () => {
      (ProductModel.find as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([]),
        }),
      });

      const sitemap = await seoService.generateSitemap(baseUrl);

      expect(sitemap).toContain('<priority>');
      expect(sitemap).toContain('<changefreq>');
      expect(sitemap).toContain('1.0');
      expect(sitemap).toContain('0.8');
    });

    it('should handle empty product list', async () => {
      (ProductModel.find as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([]),
        }),
      });

      const sitemap = await seoService.generateSitemap(baseUrl);

      expect(sitemap).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(sitemap).toContain('urlset');
      // Should still have static pages
      expect(sitemap).toContain('https://rootproducts.tn/');
    });
  });

  describe('generateRobotsTxt', () => {
    it('should generate robots.txt with proper directives', () => {
      const robotsTxt = seoService.generateRobotsTxt(baseUrl);

      expect(robotsTxt).toContain('User-agent: *');
      expect(robotsTxt).toContain('Allow: /');
      expect(robotsTxt).toContain('Disallow: /api/orders');
      expect(robotsTxt).toContain('Disallow: /admin');
      expect(robotsTxt).toContain(`Sitemap: ${baseUrl}/sitemap.xml`);
    });

    it('should include crawl delay', () => {
      const robotsTxt = seoService.generateRobotsTxt(baseUrl);

      expect(robotsTxt).toContain('Crawl-delay: 1');
    });

    it('should include request rate', () => {
      const robotsTxt = seoService.generateRobotsTxt(baseUrl);

      expect(robotsTxt).toContain('Request-rate: 30/60');
    });
  });

  describe('generateProductSchema', () => {
    it('should generate Product schema with all fields', () => {
      const mockProduct = {
        _id: 'prod-1',
        name: 'Test Product',
        description: 'Product description',
        price: 99.99,
        countInStock: 10,
        rating: 4.5,
        reviews: [
          { rating: 5, comment: 'Great' },
          { rating: 4, comment: 'Good' },
        ],
        image: 'https://example.com/image.jpg',
      };

      const schema = seoService.generateProductSchema(mockProduct as any, baseUrl);

      expect(schema['@context']).toBe('https://schema.org/');
      expect(schema['@type']).toBe('Product');
      expect(schema.name).toBe('Test Product');
      expect(schema.description).toBe('Product description');
      expect(schema.price).toBe(99.99);
      expect(schema.priceCurrency).toBe('TND');
      expect(schema.aggregateRating.ratingValue).toBe(4.5);
    });

    it('should include availability based on stock', () => {
      const inStockProduct = {
        _id: 'prod-1',
        name: 'In Stock Product',
        countInStock: 5,
      };

      const outOfStockProduct = {
        _id: 'prod-2',
        name: 'Out of Stock Product',
        countInStock: 0,
      };

      const inStockSchema = seoService.generateProductSchema(inStockProduct as any, baseUrl);
      const outOfStockSchema = seoService.generateProductSchema(outOfStockProduct as any, baseUrl);

      expect(inStockSchema.offers.availability).toBe('InStock');
      expect(outOfStockSchema.offers.availability).toBe('OutOfStock');
    });
  });

  describe('generateOrganizationSchema', () => {
    it('should generate Organization schema', () => {
      const schema = seoService.generateOrganizationSchema(baseUrl);

      expect(schema['@context']).toBe('https://schema.org/');
      expect(schema['@type']).toBe('Organization');
      expect(schema.name).toBe('Root Products');
      expect(schema.url).toBe(baseUrl);
      expect(schema.contactPoint).toBeDefined();
    });

    it('should include contact information', () => {
      const schema = seoService.generateOrganizationSchema(baseUrl);

      expect(schema.contactPoint['@type']).toBe('ContactPoint');
      expect(schema.contactPoint.telephone).toBeDefined();
      expect(schema.contactPoint.email).toBeDefined();
    });
  });

  describe('generateWebsiteSchema', () => {
    it('should generate Website schema', () => {
      const schema = seoService.generateWebsiteSchema(baseUrl);

      expect(schema['@context']).toBe('https://schema.org/');
      expect(schema['@type']).toBe('Website');
      expect(schema.url).toBe(baseUrl);
      expect(schema.potentialAction).toBeDefined();
    });

    it('should include search action', () => {
      const schema = seoService.generateWebsiteSchema(baseUrl);

      expect(schema.potentialAction['@type']).toBe('SearchAction');
      expect(schema.potentialAction.target).toBeDefined();
    });
  });

  describe('generateBreadcrumbSchema', () => {
    it('should generate BreadcrumbList schema', () => {
      const breadcrumbs = [
        { name: 'Home', url: '/' },
        { name: 'Products', url: '/products' },
        { name: 'Electronics', url: '/products/electronics' },
      ];

      const schema = seoService.generateBreadcrumbSchema(breadcrumbs, baseUrl);

      expect(schema['@context']).toBe('https://schema.org/');
      expect(schema['@type']).toBe('BreadcrumbList');
      expect(schema.itemListElement.length).toBe(3);
      expect(schema.itemListElement[0].name).toBe('Home');
      expect(schema.itemListElement[0].position).toBe(1);
    });
  });

  describe('generateProductMetaTags', () => {
    it('should generate meta tags for product', () => {
      const mockProduct = {
        _id: 'prod-1',
        name: 'Test Product',
        description: 'Product description',
        image: 'https://example.com/image.jpg',
      };

      const tags = seoService.generateProductMetaTags(mockProduct as any, baseUrl);

      expect(tags.title).toContain('Test Product');
      expect(tags.description).toBe('Product description');
      expect(tags.image).toBe('https://example.com/image.jpg');
      expect(tags.canonical).toBeDefined();
      expect(tags.og).toBeDefined();
    });

    it('should truncate long titles and descriptions', () => {
      const longProduct = {
        _id: 'prod-1',
        name: 'This is a very long product name that exceeds the recommended length for SEO',
        description: 'A'.repeat(200),
      };

      const tags = seoService.generateProductMetaTags(longProduct as any, baseUrl);

      expect(tags.title.length).toBeLessThanOrEqual(60);
      expect(tags.description.length).toBeLessThanOrEqual(160);
    });
  });

  describe('getMetaTagsForCollection', () => {
    it('should generate meta tags for category', () => {
      const tags = seoService.getMetaTagsForCollection('Electronics', baseUrl);

      expect(tags.title).toContain('Electronics');
      expect(tags.description).toBeDefined();
      expect(tags.canonical).toBeDefined();
    });
  });

  describe('generateSlug', () => {
    it('should generate URL-friendly slug', () => {
      expect(seoService['generateSlug']('Test Product')).toBe('test-product');
      expect(seoService['generateSlug']('Product with Special! Characters')).toBe('product-with-special-characters');
      expect(seoService['generateSlug']('  Spaces  Around  ')).toBe('spaces-around');
    });
  });

  describe('getSeoHealthMetrics', () => {
    it('should calculate SEO health metrics', async () => {
      (ProductModel.find as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue([
          {
            _id: 'prod-1',
            name: 'Product 1',
            description: 'Test description that is long enough for SEO',
            images: ['image.jpg'],
            seo: { title: 'SEO Title', description: 'SEO Description' },
          },
        ]),
      });

      const metrics = await seoService.getSeoHealthMetrics();

      expect(metrics.totalProducts).toBeGreaterThan(0);
      expect(metrics.productsWithSeoTags).toBeDefined();
      expect(metrics.productsWithImages).toBeDefined();
      expect(metrics.productsWithoutDescription).toBeDefined();
      expect(metrics.recommendations).toBeDefined();
    });

    it('should include recommendations', async () => {
      (ProductModel.find as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue([
          {
            _id: 'prod-1',
            name: 'Product 1',
            description: 'Short',
            images: [],
            seo: {},
          },
        ]),
      });

      const metrics = await seoService.getSeoHealthMetrics();

      expect(metrics.recommendations).toBeDefined();
      expect(metrics.recommendations.length).toBeGreaterThan(0);
    });
  });
});
