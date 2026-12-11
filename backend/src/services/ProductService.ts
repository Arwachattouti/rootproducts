import { deleteRows, insertRow, selectOne, selectRows, updateRows } from '../db/supabaseRest';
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
    const products = filtered.slice(skip, skip + limit);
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

    return product;
  }

  /**
   * Récupérer un produit par slug (SEO) — ou par identifiant historique.
   *
   * P1-22 : les anciennes URL `/product/<uuid>` restent valides. La recherche
   * par slug est tentée d'abord ; si elle ne donne rien et que la valeur
   * ressemble à un UUID, on retombe sur l'identifiant. Un produit de
   * démonstration n'est jamais renvoyé par cette voie, comme par l'id.
   */
  async getProductBySlug(slug: string): Promise<any> {
    const bySlug = await selectOne('products', { slug });
    if (bySlug && !bySlug.isDemo) return bySlug;

    const looksLikeId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
    if (looksLikeId) {
      return this.getProductById(slug);
    }

    throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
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

  // `addProductReview` a été RETIRÉ (P0-4, audit du 6 décembre 2026) : la
  // méthode écrivait un avis dans `products.reviews` sans vérifier d'achat, sans
  // modération et sans anti-doublon, et recalculait `rating` sur des avis non
  // approuvés. Les avis passent par `ReviewService` (commande livrée obligatoire,
  // statut `pending`, moyennes recalculées depuis les seuls avis approuvés).
  // Aucun autre code ne doit utiliser ce service pour publier un avis.

  /**
   * Obtenir les produits populaires
   */
  async getPopularProducts(limit: number = 10): Promise<any[]> {
    return selectRows('products', { order: 'rating.desc,review_count.desc', limit });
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
