import { deleteRows, insertRow, selectOne, selectRows, updateRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';
import { errors } from '../middleware/AsyncHandler';
import { visibleProductImages } from '../utils/productImages';

// Sélection éditoriale de l'accueil, indépendante de l'ordre et de la
// pagination du catalogue. Les slugs identifient les produits réels du seed.
const featuredProductSlugs = [
  'harissa-traditionnelle-a-la-vapeur',
  'corete-finement-moulue-mloukhia',
  'sauce-pesto-artisanale',
  'confiture-aux-agrumes',
  'couscous-complet-de-ble-dur',
  'cafe-turc-aux-agrumes',
  'miel-naturel-extra',
  'huile-de-lentisque',
];

/**
 * ProductService - Logique métier pour les produits
 */
export class ProductService {
  /** Produits de l'accueil, dans l'ordre choisi, sans inventer les absents. */
  async getFeaturedProducts(): Promise<any[]> {
    const products = await selectRows('products', {
      filters: {
        isDemo: false,
        slug: { operator: 'in', value: `(${featuredProductSlugs.map((slug) => JSON.stringify(slug)).join(',')})` },
      },
      limit: featuredProductSlugs.length,
    });
    const bySlug = new Map(products.filter((product) => !product.isDemo).map((product) => [product.slug, product]));
    return featuredProductSlugs.flatMap((slug) => {
      const product = bySlug.get(slug);
      return product ? [visibleProductImages(product)] : [];
    });
  }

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
  ): Promise<{ products: any[]; total: number; pages: number }> {
    const all = await selectRows('products', {
      filters: {
        // Catalogue réel uniquement en boutique publique : les produits
        // démo (is_demo) restent visibles en base, jamais côté client.
        isDemo: false,
        ...(filters?.category ? { category: filters.category } : {}),
        ...(filters?.inStock ? { countInStock: { operator: 'gt', value: 0 } } : {}),
      },
      order: filters?.sortBy === 'price' ? 'price.asc' : filters?.sortBy === 'rating' ? 'rating.desc' : 'created_at.desc',
      limit: 1000,
    });
    const needle = filters?.search?.trim().toLocaleLowerCase();
    const filtered = all.filter(product =>
      (filters?.minPrice === undefined || Number(product.price) >= filters.minPrice) &&
      (filters?.maxPrice === undefined || Number(product.price) <= filters.maxPrice) &&
      (!needle || `${product.name} ${product.description} ${product.category}`.toLocaleLowerCase().includes(needle))
    );
    const skip = (page - 1) * limit;
    const products = filtered.slice(skip, skip + limit).map(visibleProductImages);
    const total = filtered.length;

    return {
      products,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  /**
   * Récupérer un produit par ID
   */
  async getProductById(id: string): Promise<any> {
    const product = await selectOne('products', { id });

    // Les produits démo ne sont jamais exposés publiquement (même par ID direct).
    if (!product || product.isDemo) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    return visibleProductImages(product);
  }

  /**
   * Récupérer un produit par slug (SEO)
   */
  async getProductBySlug(slug: string): Promise<any> {
    const product = await selectOne('products', { slug });

    if (!product || product.isDemo) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    return visibleProductImages(product);
  }

  /**
   * Créer un produit
   */
  async createProduct(data: any): Promise<any> {
    const slug = data.slug || String(data.name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    // `isDemo` est forcé : un produit créé par l'admin est toujours un vrai
    // produit de catalogue (la boutique publique filtre isDemo = true).
    const product = await insertRow('products', { ...data, slug, isDemo: false });

    logger.info('Product created', { productId: product._id, name: product.name });
    return product;
  }

  /**
   * Mettre à jour un produit
   */
  async updateProduct(id: string, data: any): Promise<any> {
    const product = (await updateRows('products', { id }, data))[0];

    if (!product) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    logger.info('Product updated', { productId: id });
    return product;
  }

  /**
   * Supprimer un produit
   */
  async deleteProduct(id: string): Promise<any> {
    const product = await selectOne('products', { id });

    if (!product) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    await deleteRows('products', { id });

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
  ): Promise<any> {
    const product = await selectOne('products', { id: productId });

    if (!product) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    // Ajouter l'avis
    const reviews = [...(product.reviews || []), {
      user: userId as any,
      name: '', // À récupérer du user si nécessaire
      rating,
      comment,
      createdAt: new Date(),
      updatedAt: new Date(),
    }];

    // Recalculer la note moyenne
    const totalRating = reviews.reduce((sum: number, r: any) => sum + Number(r.rating), 0);
    const updated = (await updateRows('products', { id: productId }, {
      reviews,
      rating: Math.round((totalRating / reviews.length) * 10) / 10,
      reviewCount: reviews.length,
    }))[0];

    logger.info('Review added', { productId, userId, rating });
    return updated;
  }

  /**
   * Obtenir les produits populaires
   */
  async getPopularProducts(limit: number = 10): Promise<any[]> {
    const products = await selectRows('products', { filters: { isDemo: false }, order: 'rating.desc,review_count.desc', limit });
    return products.filter(product => !product.isDemo).map(visibleProductImages);
  }

  /**
   * Obtenir les produits en rupture de stock
   */
  async getLowStockProducts(threshold: number = 10): Promise<any[]> {
    const products = await selectRows('products', { filters: { countInStock: { operator: 'gt', value: 0 } }, order: 'count_in_stock.asc', limit: 1000 });
    return products.filter(product => product.countInStock <= threshold);
  }

  /**
   * Mettre à jour le stock d'un produit
   */
  async updateProductStock(productId: string, quantityChange: number): Promise<any> {
    const product = await selectOne('products', { id: productId });

    if (!product) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    const newStock = (product.countInStock || 0) + quantityChange;
    if (newStock < 0) {
      throw errors.badRequest(
        'La quantité ne peut pas être négative',
        'INVALID_STOCK'
      );
    }

    const updated = (await updateRows('products', { id: productId }, { countInStock: newStock }))[0];

    logger.info('Product stock updated', { productId, quantityChange, newStock });
    return updated;
  }

  /**
   * Obtenir les produits par catégorie
   */
  async getProductsByCategory(
    category: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{ products: any[]; total: number; pages: number }> {
    return this.getProducts(page, limit, { category });
  }
}

// Export un singleton
export const productService = new ProductService();
