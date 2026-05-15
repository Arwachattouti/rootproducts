import ProductModel, { IProduct } from '../models/ProductModel';
import { logger } from '../utils/logger';
import { errors } from '../middleware/AsyncHandler';

/**
 * ProductService - Logique métier pour les produits
 */
export class ProductService {
  /**
   * Récupérer tous les produits avec pagination et filtres
   */
  async getProducts(
    page: number = 1,
    limit: number = 20,
    filters?: {
      category?: string;
      minPrice?: number;
      maxPrice?: number;
      inStock?: boolean;
      search?: string;
      sortBy?: 'name' | 'price' | 'rating' | 'newest';
    }
  ): Promise<{ products: IProduct[]; total: number; pages: number }> {
    const skip = (page - 1) * limit;
    const query: any = {};

    // Filtres
    if (filters?.category) {
      query.category = filters.category;
    }

    if (filters?.minPrice !== undefined || filters?.maxPrice !== undefined) {
      query.price = {};
      if (filters?.minPrice !== undefined) {
        query.price.$gte = filters.minPrice;
      }
      if (filters?.maxPrice !== undefined) {
        query.price.$lte = filters.maxPrice;
      }
    }

    if (filters?.inStock) {
      query.countInStock = { $gt: 0 };
    }

    // Recherche full-text
    let sortQuery = {};
    if (filters?.search) {
      query.$text = { $search: filters.search };
      // Si recherche full-text, trier par score de pertinence
      sortQuery = { score: { $meta: 'textScore' } };
    } else {
      // Trier par colonne
      switch (filters?.sortBy) {
        case 'price':
          sortQuery = { price: 1 };
          break;
        case 'rating':
          sortQuery = { rating: -1 };
          break;
        case 'newest':
          sortQuery = { createdAt: -1 };
          break;
        default:
          sortQuery = { createdAt: -1 };
      }
    }

    const [products, total] = await Promise.all([
      ProductModel.find(query)
        .sort(sortQuery)
        .skip(skip)
        .limit(limit)
        .lean(), // .lean() pour les performances (pas de documents Mongoose)
      ProductModel.countDocuments(query),
    ]);

    return {
      products,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  /**
   * Récupérer un produit par ID
   */
  async getProductById(id: string): Promise<IProduct> {
    const product = await ProductModel.findById(id);

    if (!product) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    return product;
  }

  /**
   * Récupérer un produit par slug (SEO)
   */
  async getProductBySlug(slug: string): Promise<IProduct> {
    const product = await ProductModel.findOne({ slug });

    if (!product) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    return product;
  }

  /**
   * Créer un produit
   */
  async createProduct(data: any): Promise<IProduct> {
    const product = new ProductModel(data);
    await product.save();

    logger.info('Product created', { productId: product._id, name: product.name });
    return product;
  }

  /**
   * Mettre à jour un produit
   */
  async updateProduct(id: string, data: any): Promise<IProduct> {
    const product = await ProductModel.findByIdAndUpdate(id, data, { new: true });

    if (!product) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    logger.info('Product updated', { productId: id });
    return product;
  }

  /**
   * Supprimer un produit
   */
  async deleteProduct(id: string): Promise<IProduct> {
    const product = await ProductModel.findByIdAndDelete(id);

    if (!product) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    logger.info('Product deleted', { productId: id });
    return product;
  }

  /**
   * Ajouter un avis/review à un produit
   */
  async addProductReview(
    productId: string,
    userId: string,
    rating: number,
    comment: string
  ): Promise<IProduct> {
    const product = await ProductModel.findById(productId);

    if (!product) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    // Ajouter l'avis
    product.reviews.push({
      user: userId as any,
      name: '', // À récupérer du user si nécessaire
      rating,
      comment,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    // Recalculer la note moyenne
    const totalRating = product.reviews.reduce((sum, r) => sum + r.rating, 0);
    product.rating = Math.round((totalRating / product.reviews.length) * 10) / 10;
    product.reviewCount = product.reviews.length;

    await product.save();

    logger.info('Review added', { productId, userId, rating });
    return product;
  }

  /**
   * Obtenir les produits populaires
   */
  async getPopularProducts(limit: number = 10): Promise<IProduct[]> {
    return ProductModel.find()
      .sort({ rating: -1, reviewCount: -1 })
      .limit(limit)
      .lean();
  }

  /**
   * Obtenir les produits en rupture de stock
   */
  async getLowStockProducts(threshold: number = 10): Promise<IProduct[]> {
    return ProductModel.find({
      countInStock: { $gt: 0, $lte: threshold },
    }).sort({ countInStock: 1 });
  }

  /**
   * Obtenir les produits par catégorie
   */
  async getProductsByCategory(
    category: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{ products: IProduct[]; total: number; pages: number }> {
    return this.getProducts(page, limit, { category });
  }
}

// Export un singleton
export const productService = new ProductService();
