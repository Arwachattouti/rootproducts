import { callRpc, insertRow, selectOne, selectRows, updateRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';
import { errors } from '../middleware/AsyncHandler';

/**
 * Avis clients vérifiés (P0-4 / P0-5 de l'audit du 6 décembre 2026).
 *
 * Règles, toutes appliquées côté serveur — jamais côté navigateur :
 *  1. pour déposer un avis, le client doit avoir une commande **livrée**
 *     (`status = 'delivered'`) qui contient ce produit ;
 *  2. un seul avis par client et par produit (contrainte d'unicité en base) ;
 *  3. un avis est créé en `pending` : il n'apparaît nulle part avant une
 *     décision de modération explicite ;
 *  4. seuls les avis `approved` entrent dans la note et le compteur du
 *     produit, recalculés par `refresh_product_review_stats()`.
 *
 * Aucun avis n'est inventé, aucun avis n'est publié sans preuve d'achat.
 */

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  orderId: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  createdAt: string;
  moderatedAt?: string | null;
  rejectionReason?: string | null;
  /** Renseignés par les jointures d'affichage. */
  productName?: string;
  userName?: string;
  userEmail?: string;
  orderNumber?: string | null;
}

interface DeliveredLine {
  product?: string;
  name?: string;
  quantity?: number;
}

/** Une commande contient-elle ce produit ? (identifiants texte) */
const orderContainsProduct = (items: unknown, productId: string): boolean => {
  if (!Array.isArray(items)) return false;
  return items.some((item: DeliveredLine) => String(item?.product ?? '') === String(productId));
};

const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: 'en attente de confirmation',
  confirmed: 'confirmée',
  shipped: 'expédiée',
  delivered: 'livrée',
  cancelled: 'annulée',
};

export class ReviewService {
  /**
   * Commandes du client contenant ce produit, avec l'état qui autorise l'avis.
   * Sert à expliquer au client **pourquoi** il peut ou ne peut pas noter :
   * « en attente de livraison » est plus utile qu'un simple refus.
   */
  async eligibility(userId: string, productId: string): Promise<{
    canReview: boolean;
    alreadyReviewed: boolean;
    pendingOrderStatus: string | null;
    deliveredOrderId: string | null;
  }> {
    const [existing, orders] = await Promise.all([
      selectOne('product_reviews', { productId, userId }, 'id,status'),
      selectRows('orders', {
        filters: { userId },
        select: 'id,status,items',
        order: 'created_at.desc',
        limit: 100,
      }),
    ]);

    const matching = (orders as any[]).filter((order) => orderContainsProduct(order.items, productId));
    const delivered = matching.find((order) => order.status === 'delivered');
    // Le statut le plus avancé rencontré, pour un message honnête.
    const rank = ['cancelled', 'pending', 'confirmed', 'shipped', 'delivered'];
    const pendingOrder = matching
      .filter((order) => order.status !== 'delivered')
      .sort((a, b) => rank.indexOf(b.status) - rank.indexOf(a.status))[0];

    return {
      canReview: Boolean(delivered) && !existing,
      alreadyReviewed: Boolean(existing),
      pendingOrderStatus: pendingOrder?.status ?? null,
      deliveredOrderId: delivered?.id ?? null,
    };
  }

  /**
   * Dépose un avis. Refuse tout ce qui n'est pas prouvé : produit inconnu,
   * commande absente, commande non livrée, doublon.
   */
  async createReview(input: {
    userId: string;
    productId: string;
    rating: number;
    comment: string;
  }): Promise<{ review: ProductReview; message: string }> {
    const product = await selectOne('products', { id: input.productId }, 'id,name,is_demo');
    if (!product) {
      throw errors.notFound('Produit non trouvé', 'PRODUCT_NOT_FOUND');
    }

    const state = await this.eligibility(input.userId, input.productId);
    if (state.alreadyReviewed) {
      throw errors.conflict(
        'Vous avez déjà publié un avis sur ce produit.',
        'REVIEW_ALREADY_EXISTS',
      );
    }
    if (!state.deliveredOrderId) {
      if (state.pendingOrderStatus) {
        throw errors.forbidden(
          `Vous pourrez noter ce produit une fois votre commande livrée (elle est aujourd’hui ${
            ORDER_STATUS_LABEL[state.pendingOrderStatus] ?? 'en cours'
          }).`,
          'REVIEW_ORDER_NOT_DELIVERED',
        );
      }
      throw errors.forbidden(
        'Les avis sont réservés aux clients ayant reçu ce produit : aucune commande livrée contenant ce produit n’a été trouvée sur votre compte.',
        'REVIEW_PURCHASE_REQUIRED',
      );
    }

    const inserted = await insertRow('product_reviews', {
      productId: input.productId,
      userId: input.userId,
      orderId: state.deliveredOrderId,
      rating: input.rating,
      comment: input.comment.trim(),
      status: 'pending',
    });

    logger.info('Review submitted for moderation', {
      reviewId: (inserted as any)?._id,
      productId: input.productId,
      userId: input.userId,
    });

    return {
      review: inserted as unknown as ProductReview,
      message:
        'Merci, votre avis a bien été enregistré. Il sera publié après vérification par l’équipe.',
    };
  }

  /** File de modération (admin) : les plus anciens d'abord. */
  async listForModeration(status?: ReviewStatus): Promise<ProductReview[]> {
    const rows = (await selectRows('product_reviews', {
      filters: status ? { status } : {},
      order: 'created_at.asc',
      limit: 500,
    })) as any[];

    // Jointures lisibles sans requête par ligne (N+1) : on charge les
    // référentiels une fois et on compose en mémoire.
    const [products, users, orders] = await Promise.all([
      selectRows('products', { select: 'id,name', limit: 1000 }),
      selectRows('app_users', { select: 'id,first_name,last_name,email', limit: 1000 }),
      selectRows('orders', { select: 'id', limit: 1000 }),
    ]);
    const productById = new Map((products as any[]).map((p) => [p.id, p.name]));
    const userById = new Map(
      (users as any[]).map((u) => [
        u.id,
        {
          name: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email,
          email: u.email,
        },
      ]),
    );
    const orderIds = new Set((orders as any[]).map((o) => o.id));

    return rows.map((row) => ({
      ...row,
      productName: productById.get(row.productId) ?? '(produit retiré)',
      userName: userById.get(row.userId)?.name ?? '(compte supprimé)',
      userEmail: userById.get(row.userId)?.email,
      // Une commande supprimée invalide la preuve d'achat : l'admin doit le voir.
      orderNumber: orderIds.has(row.orderId) ? row.orderId.slice(0, 8).toUpperCase() : null,
    }));
  }

  /** Nombre d'avis à modérer (pastille du menu). */
  async pendingCount(): Promise<number> {
    const rows = await selectRows('product_reviews', {
      filters: { status: 'pending' },
      select: 'id',
      limit: 1000,
    });
    return rows.length;
  }

  /**
   * Décision de modération. Publier ou refuser recalcule les compteurs du
   * produit à partir des seuls avis approuvés : aucune note ne peut plus
   * rester affichée après un retrait.
   */
  async moderate(input: {
    reviewId: string;
    status: 'approved' | 'rejected';
    moderatorId: string;
    rejectionReason?: string;
  }): Promise<ProductReview> {
    const review = await selectOne('product_reviews', { id: input.reviewId });
    if (!review) {
      throw errors.notFound('Avis introuvable', 'REVIEW_NOT_FOUND');
    }

    const updated = (
      await updateRows(
        'product_reviews',
        { id: input.reviewId },
        {
          status: input.status,
          moderatedBy: input.moderatorId,
          moderatedAt: new Date().toISOString(),
          rejectionReason:
            input.status === 'rejected' ? (input.rejectionReason ?? '').trim() || null : null,
        },
      )
    )[0];

    try {
      await callRpc('refresh_product_review_stats', { p_product_id: review.productId });
    } catch (error: any) {
      // Le recalcul est indispensable à la cohérence publique : on remonte
      // l'erreur plutôt que de laisser un avis publié sans compteur.
      logger.error('Review stats refresh failed', {
        productId: review.productId,
        error: error?.message,
      });
      throw errors.internalServer(
        'Avis enregistré mais les notes du produit n’ont pas pu être recalculées. Réessayez.',
        'REVIEW_STATS_FAILED',
      );
    }

    logger.info('Review moderated', {
      reviewId: input.reviewId,
      status: input.status,
      moderatorId: input.moderatorId,
    });

    return updated as unknown as ProductReview;
  }

  /** Avis publiés du client connecté (pour lui montrer l'état de ses envois). */
  async listMine(userId: string): Promise<ProductReview[]> {
    return (await selectRows('product_reviews', {
      filters: { userId },
      order: 'created_at.desc',
      limit: 100,
    })) as unknown as ProductReview[];
  }
}

export const reviewService = new ReviewService();
