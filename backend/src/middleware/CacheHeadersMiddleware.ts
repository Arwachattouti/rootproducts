import { Request, Response, NextFunction } from 'express';

/**
 * Cache Headers Middleware
 * Sets appropriate Cache-Control headers based on route and content type
 */

/**
 * Configuration for different cache policies
 */
const cacheConfig = {
  // Static assets: cache forever (fingerprinted by build tool)
  static: {
    maxAge: 31536000, // 1 year
    sMaxAge: 31536000,
    immutable: true,
  },
  // User data: no cache (always fresh)
  api_user: {
    maxAge: 0,
    sMaxAge: 0,
    private: true,
  },
  // Product data: moderate cache (products don't change often)
  api_products: {
    maxAge: 3600, // 1 hour
    sMaxAge: 86400, // 24 hours (CDN)
    public: true,
  },
  // Home page: cache for short period
  homepage: {
    maxAge: 300, // 5 minutes
    sMaxAge: 3600, // 1 hour (CDN)
    public: true,
  },
  // HTML pages: moderate cache
  html: {
    maxAge: 300, // 5 minutes
    sMaxAge: 3600,
    public: true,
  },
  // Images: long cache
  images: {
    maxAge: 604800, // 7 days
    sMaxAge: 31536000, // 1 year (CDN)
    public: true,
  },
};

/**
 * Generate Cache-Control header value
 */
const generateCacheControl = (config: any): string => {
  const parts: string[] = [];

  if (config.private) {
    parts.push('private');
  } else {
    parts.push('public');
  }

  parts.push(`max-age=${config.maxAge}`);

  if (config.sMaxAge) {
    parts.push(`s-maxage=${config.sMaxAge}`);
  }

  if (config.immutable) {
    parts.push('immutable');
  }

  if (config.mustRevalidate !== false) {
    parts.push('must-revalidate');
  }

  return parts.join(', ');
};

/**
 * Main cache headers middleware
 */
export const cacheHeaders = (req: Request, res: Response, next: NextFunction): void => {
  const path = req.path;
  const method = req.method;

  // Skip cache headers for non-GET requests
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Cache-Control', 'no-store');
    return next();
  }

  // Static assets (CSS, JS, images with hash)
  if (/\.(js|css|woff|woff2|ttf|eot|svg)(\?|$)/.test(path)) {
    const cacheControl = generateCacheControl(cacheConfig.static);
    res.setHeader('Cache-Control', cacheControl);
    return next();
  }

  // API routes
  if (path.startsWith('/api/')) {
    // User-specific data: no cache
    if (path.includes('/orders') || path.includes('/users') || path.includes('/cart')) {
      const cacheControl = generateCacheControl(cacheConfig.api_user);
      res.setHeader('Cache-Control', cacheControl);
      return next();
    }

    // Public data: cache appropriately
    if (path.includes('/products')) {
      const cacheControl = generateCacheControl(cacheConfig.api_products);
      res.setHeader('Cache-Control', cacheControl);
      return next();
    }

    // Default API cache: short cache, must revalidate
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, must-revalidate');
    return next();
  }

  // Image files
  if (/\.(png|jpg|jpeg|gif|webp|svg)(\?|$)/.test(path)) {
    const cacheControl = generateCacheControl(cacheConfig.images);
    res.setHeader('Cache-Control', cacheControl);
    res.setHeader('ETag', `"${Date.now()}"`); // Simple ETag
    return next();
  }

  // Sitemap and robots.txt
  if (path === '/sitemap.xml' || path === '/robots.txt') {
    res.setHeader('Cache-Control', 'public, max-age=604800'); // 1 week
    return next();
  }

  // Home page
  if (path === '/' || path === '/index.html') {
    const cacheControl = generateCacheControl(cacheConfig.homepage);
    res.setHeader('Cache-Control', cacheControl);
    return next();
  }

  // HTML pages
  if (path.endsWith('.html') || !path.includes('.')) {
    const cacheControl = generateCacheControl(cacheConfig.html);
    res.setHeader('Cache-Control', cacheControl);
    return next();
  }

  // Default: short cache
  res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
  next();
};

/**
 * Versioned assets middleware
 * Ensures versioned assets (with hash) are cached forever
 */
export const versionedAssetsCache = (req: Request, res: Response, next: NextFunction): void => {
  // Check for version hash in filename (e.g., app.abc123.js)
  if (/\.[a-f0-9]{8,}\.(js|css|woff|woff2)$/.test(req.path)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', `"${req.path.split('.')[1]}"`);
  }
  next();
};

/**
 * Conditional request middleware (304 Not Modified)
 */
export const conditionalRequests = (req: Request, res: Response, next: NextFunction): void => {
  // Check ETag
  if (req.headers['if-none-match'] === res.getHeader('ETag')) {
    res.status(304).end();
    return;
  }

  // Check If-Modified-Since
  const ifModifiedSince = req.headers['if-modified-since'];
  if (ifModifiedSince) {
    const clientDate = new Date(ifModifiedSince);
    const serverDate = new Date(res.getHeader('Last-Modified') as string);

    if (serverDate <= clientDate) {
      res.status(304).end();
      return;
    }
  }

  next();
};

/**
 * CORS and security headers for cached content
 */
export const cacheSecurityHeaders = (req: Request, res: Response, next: NextFunction): void => {
  // Vary header for caching different versions
  res.setHeader('Vary', 'Accept, Accept-Encoding, Accept-Language');

  // X-Content-Type-Options
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // X-Frame-Options (for clickjacking protection)
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  // X-XSS-Protection
  res.setHeader('X-XSS-Protection', '1; mode=block');

  next();
};

/**
 * Compression headers
 */
export const compressionHeaders = (req: Request, res: Response, next: NextFunction): void => {
  const acceptEncoding = req.headers['accept-encoding'] || '';

  if (acceptEncoding.includes('gzip')) {
    res.setHeader('Content-Encoding', 'gzip');
  } else if (acceptEncoding.includes('deflate')) {
    res.setHeader('Content-Encoding', 'deflate');
  } else if (acceptEncoding.includes('br')) {
    res.setHeader('Content-Encoding', 'br');
  }

  next();
};

/**
 * Clear cache middleware (for invalidating specific routes)
 */
export const invalidateCache = (paths: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (paths.includes(req.path)) {
      // Set no-cache for these paths to force revalidation
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    }
    next();
  };
};

export default {
  cacheHeaders,
  versionedAssetsCache,
  conditionalRequests,
  cacheSecurityHeaders,
  compressionHeaders,
  invalidateCache,
};
