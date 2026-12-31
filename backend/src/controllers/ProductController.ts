import { Request, Response } from 'express';
import { ZodIssue } from 'zod';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { productService } from '../services/ProductService';
import { validateProduct } from '../validations/ProductValidation';
import { validateCreateReview } from '../validations/OrderValidation';
import { getPaginationParams, formatPaginatedResponse } from '../utils/PaginationHelper';
import { errors } from '../middleware/AsyncHandler';
import { logger } from '../utils/logger';
import { selectRows } from '../db/supabaseRest';
import { getRouteParam } from '../utils/RouteParams';
import { readCatalogQuery } from '../utils/catalogQuery';

/**
 * GET /api/v1/products - Récupérer tous les produits avec pagination
 */
export const getProducts = async (req: Request, res: Response): Promise<void> => {
  const { page, limit } = getPaginationParams(req);

  // Extraire les filtres
  const filters = {
    category: req.query.category as string,
    minPrice: req.query.minPrice ? parseFloat(req.query.minPrice as string) : undefined,
    maxPrice: req.query.maxPrice ? parseFloat(req.query.maxPrice as string) : undefined,
    inStock: req.query.inStock === 'true',
    search: req.query.search as string,
    sortBy: (req.query.sortBy as any) || 'newest',
  };

  const { products, total, pages } = await productService.getProducts(
    page,
    limit,
    filters
  );

  res.status(200).json(
    formatPaginatedResponse(products, total, page, limit)
  );
};

/** GET /api/products/catalog/search - Filtres et pagination sur tout le catalogue. */
export const getCatalogPage = async (req: Request, res: Response): Promise<void> => {
  const query = readCatalogQuery(req.query);
  const { products, total, maxPrice } = await productService.searchCatalog(query);
  res.status(200).json({
    ...formatPaginatedResponse(products, total, query.page, query.limit),
    maxPrice,
  });
};

/** GET /api/products/featured - Sélection éditoriale de l'accueil. */
export const getFeaturedProducts = async (_req: Request, res: Response): Promise<void> => {
  const products = await productService.getFeaturedProducts();
  res.status(200).json({ success: true, data: products });
};

/**
 * GET /api/v1/products/:id - Récupérer un produit par ID
 */
export const getProductById = async (req: Request, res: Response): Promise<void> => {
  const id = getRouteParam(req, 'id');
  const product = await productService.getProductById(id);

  res.status(200).json({
    success: true,
    data: product,
  });
};

/**
 * POST /api/v1/products - Créer un produit (admin)
 */
export const createProduct = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  // Valider les données
  const validation = validateProduct(req.body);
  if (!validation.success) {
    const errors_list = validation.error.issues.map((err: ZodIssue) => ({
      field: err.path.join('.'),
      message: err.message,
    }));
    res.status(400).json({
      success: false,
      message: 'Données de produit invalides',
      errors: errors_list,
    });
    return;
  }

  const product = await productService.createProduct(validation.data);

  res.status(201).json({
    success: true,
    message: 'Produit créé avec succès',
    data: product,
  });
};

/**
 * PUT /api/v1/products/:id - Mettre à jour un produit (admin)
 */
export const updateProduct = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const id = getRouteParam(req, 'id');

  // Valider les données (même schéma que création)
  const validation = validateProduct(req.body);
  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: 'Données invalides',
      errors: validation.error.issues,
    });
    return;
  }

  const product = await productService.updateProduct(id, validation.data);

  res.status(200).json({
    success: true,
    message: 'Produit mis à jour',
    data: product,
  });
};

/**
 * DELETE /api/v1/products/:id - Supprimer un produit (admin)
 */
export const deleteProduct = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const id = getRouteParam(req, 'id');
  const product = await productService.deleteProduct(id);

  res.status(200).json({
    success: true,
    message: 'Produit supprimé',
    data: product,
  });
};

/**
 * POST /api/v1/products/:id/reviews - Ajouter un avis (utilisateur connecté)
 */
export const createProductReview = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw errors.unauthorized();
  }

  const id = getRouteParam(req, 'id');

  // Valider les données
  const validation = validateCreateReview(req.body);
  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: 'Données d\'avis invalides',
      errors: validation.error.issues,
    });
    return;
  }

  const { rating, comment } = validation.data;

  const product = await productService.addProductReview(
    id,
    req.user._id.toString(),
    rating,
    comment
  );

  res.status(201).json({
    success: true,
    message: 'Avis ajouté avec succès',
    data: product,
  });
};

/**
 * PUT /api/v1/products/seed - Mettre à jour les produits manquants (admin, SEED ONLY)
 * À utiliser pour initialiser les données
 */
export const updateExistingProducts = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const products = await selectRows('products', { select: 'id,rating,count_in_stock', limit: 1000 });
  const incompleteCount = products.filter(product => product.rating === null || product.countInStock === null).length;
  logger.info('Legacy demo-data endpoint checked products without inventing catalogue facts');
  res.status(200).json({
    success: true,
    message: 'Aucune donnée commerciale fictive ajoutée. Complétez les fiches produit depuis le catalogue.',
    modifiedCount: 0,
    incompleteCount,
  });
};
/**
 * GET /api/v1/products/popular - Récupérer les produits populaires
 */
export const getPopularProducts = async (req: Request, res: Response): Promise<void> => {
  const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);
  const products = await productService.getPopularProducts(limit);

  res.status(200).json({
    success: true,
    data: products,
  });
};

/**
 * GET /api/v1/products/low-stock - Récupérer les produits en rupture de stock (admin)
 */
export const getLowStockProducts = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const threshold = parseInt(req.query.threshold as string) || 10;
  const products = await productService.getLowStockProducts(threshold);

  res.status(200).json({
    success: true,
    data: products,
    count: products.length,
  });
};

// Import ProductModel pour seed
import ProductModel from '../models/ProductModel';
