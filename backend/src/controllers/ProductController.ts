import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { productService } from '../services/ProductService';
import { validateProduct } from '../validations/ProductValidation';
import { validateCreateReview } from '../validations/OrderValidation';
import { getPaginationParams, formatPaginatedResponse } from '../utils/PaginationHelper';
import { errors } from '../middleware/AsyncHandler';
import { logger } from '../utils/logger';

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

/**
 * GET /api/v1/products/:id - Récupérer un produit par ID
 */
export const getProductById = async (req: Request, res: Response): Promise<void> => {
  const { id } = req.params;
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
    const errors_list = validation.error.errors.map(err => ({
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
  const { id } = req.params;

  // Valider les données (même schéma que création)
  const validation = validateProduct(req.body);
  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: 'Données invalides',
      errors: validation.error.errors,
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
  const { id } = req.params;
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

  const { id } = req.params;

  // Valider les données
  const validation = validateCreateReview(req.body);
  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: 'Données d\'avis invalides',
      errors: validation.error.errors,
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
  logger.warn('Seeding products with default data');

  const defaultUpdateFields = {
    countInStock: 10,
    rating: 4.5,
    reviewCount: 50,
    weight: '500g',
    origin: 'Tunisie',
    benefits: ['Riche en vitamines', '100% Naturel', 'Sans conservateurs'],
    ingredients: ['Ingrédients non spécifiés (À mettre à jour)'],
  };

  const result = await ProductModel.updateMany(
    { $or: [{ rating: { $exists: false } }, { countInStock: 0 }] },
    { $set: { ...defaultUpdateFields } },
    { runValidators: false }
  );

  res.status(200).json({
    success: true,
    message: `${result.modifiedCount} produits mis à jour`,
    modifiedCount: result.modifiedCount,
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
