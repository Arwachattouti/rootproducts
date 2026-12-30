import { insertRow, selectOne, selectRows, updateRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';
import { errors } from '../middleware/AsyncHandler';

/**
 * Service des retours et remboursements — **sur Postgres (Supabase)**.
 *
 * Ce service interrogeait auparavant MongoDB (`ReturnModel`). L'application ne
 * dispose d'aucune base Mongo : chaque appel attendait 10 secondes puis levait
 * « Operation `returns.find()` buffering timed out ». La page « Retours » du
 * back-office ne pouvait donc jamais afficher de données, et aucune décision
 * n'était enregistrable.
 *
 * Le schéma `public.returns` existe déjà (migration initiale). Les noms de
 * colonnes utilisés ici sont ceux du schéma vérifié en production :
 *   id, order_id, user_id, reason, description, photos, status,
 *   refund_amount, refund_status, approved_by, approved_at,
 *   rejection_reason, received_at, completed_at, notes, created_at
 */

export type ReturnStatus = 'requested' | 'approved' | 'rejected' | 'in_transit' | 'received' | 'completed';

export interface ReturnRow {
  id: string;
  orderId: string;
  userId: string | null;
  reason: string;
  description?: string | null;
  photos?: string[] | null;
  status: ReturnStatus;
  refundAmount?: number | string | null;
  refundStatus?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  receivedAt?: string | null;
  completedAt?: string | null;
  notes?: string | null;
  createdAt?: string;
  // Champs joints pour l'affichage (facultatifs).
  orderNumber?: number | null;
  order?: { id: string; status?: string; total?: number | string } | null;
  user?: { firstName?: string | null; lastName?: string | null; email?: string | null } | null;
}

const asNumber = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const byId = (id: string) => selectOne<ReturnRow>('returns', { id });

/** Retourne la ligne ou lève une 404 explicite (jamais un 500 Mongo). */
const requireReturn = async (id: string): Promise<ReturnRow> => {
  const row = await byId(id);
  if (!row) throw errors.notFound('Demande de retour non trouvée', 'RETURN_NOT_FOUND');
  return row;
};

/** Enrichit chaque retour avec sa propre commande et son propre client. */
const withRelations = async (rows: ReturnRow[]): Promise<ReturnRow[]> => {
  if (rows.length === 0) return [];

  const orderIds = [...new Set(rows.map((row) => row.orderId).filter(Boolean))];
  const userIds = [...new Set(rows.map((row) => row.userId).filter(Boolean))] as string[];

  // Un simple LIMIT sans filtre peut renvoyer d'autres commandes. Le filtre
  // PostgREST « in » permet de charger uniquement les UUID liés, en deux appels.
  const inIds = (ids: string[]) => ({ operator: 'in', value: `(${ids.map((id) => JSON.stringify(id)).join(',')})` });
  const [orders, users] = await Promise.all([
    orderIds.length
      ? selectRows<Record<string, any>>('orders', { filters: { id: inIds(orderIds) }, select: 'id,status,total,order_number,is_demo', limit: orderIds.length }).catch(() => [])
      : Promise.resolve([]),
    userIds.length
      ? selectRows<Record<string, any>>('app_users', { filters: { id: inIds(userIds) }, select: 'id,first_name,last_name,email', limit: userIds.length }).catch(() => [])
      : Promise.resolve([]),
  ]);
  const orderById = new Map(orders.map((order) => [String(order.id), order]));
  const userById = new Map(users.map((user) => [String(user.id), user]));

  return rows.map((row) => {
    const order = orderById.get(String(row.orderId));
    const user = userById.get(String(row.userId));
    return {
      ...row,
      // Le numéro de commande est distinct du numéro de facture et de l'UUID.
      orderNumber: order?.orderNumber ?? null,
      order: order ? { id: String(order.id), status: order.status, total: asNumber(order.total) } : null,
      user: user
        ? { firstName: user.firstName, lastName: user.lastName, email: user.email }
        : null,
    };
  });
};

export class ReturnService {
  /**
   * Créer une demande de retour par le client.
   * Seules les commandes livrées et non déjà en cours de retour sont acceptées.
   */
  async createReturnRequest(
    orderId: string,
    userId: string,
    data: {
      reason: 'defective' | 'wrong_item' | 'not_as_described' | 'changed_mind' | 'other';
      description: string;
      photos?: string[];
    },
  ): Promise<ReturnRow> {
    const order = await selectOne<Record<string, any>>('orders', { id: orderId });
    if (!order) throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    if (String(order.userId) !== String(userId)) {
      throw errors.forbidden('Vous n’avez pas accès à cette commande');
    }
    if (order.status !== 'delivered') {
      throw errors.badRequest('Seules les commandes livrées peuvent être retournées', 'ORDER_NOT_DELIVERED');
    }

    const open = await selectRows<ReturnRow>('returns', { filters: { orderId }, limit: 20 });
    if (open.some((row) => ['requested', 'approved', 'in_transit'].includes(row.status))) {
      throw errors.conflict(
        'Une demande de retour est déjà en cours pour cette commande',
        'RETURN_ALREADY_EXISTS',
      );
    }

    const created = await insertRow<ReturnRow>('returns', {
      orderId,
      userId,
      reason: data.reason,
      description: data.description,
      photos: data.photos || [],
      refundAmount: asNumber(order.total),
      status: 'requested',
    });

    logger.info('Return request created', { returnId: created.id, orderId, userId });
    return created;
  }

  /** Retours d'un client, du plus récent au plus ancien. */
  async getCustomerReturns(userId: string, limit = 10): Promise<ReturnRow[]> {
    const rows = await selectRows<ReturnRow>('returns', {
      filters: { userId },
      order: 'created_at.desc',
      limit,
    });
    return withRelations(rows);
  }

  /** Tous les retours (back-office), filtrables par statut et motif. */
  async getAllReturns(
    filter?: { status?: string; reason?: string },
    limit = 50,
  ): Promise<ReturnRow[]> {
    const filters: Record<string, any> = {};
    if (filter?.status) filters.status = filter.status;
    if (filter?.reason) filters.reason = filter.reason;

    const rows = await selectRows<ReturnRow>('returns', {
      filters,
      order: 'created_at.desc',
      limit,
    });
    return withRelations(rows);
  }

  /** Approuver un retour : la décision est irréversible et déclenche le remboursement. */
  async approveReturn(returnId: string, approvedBy: string, notes?: string): Promise<ReturnRow> {
    const current = await requireReturn(returnId);
    if (current.status !== 'requested') {
      throw errors.badRequest('Seules les demandes en attente peuvent être approuvées', 'INVALID_STATUS');
    }

    const [updated] = await updateRows<ReturnRow>('returns', { id: returnId }, {
      status: 'approved',
      approvedBy,
      approvedAt: new Date().toISOString(),
      refundStatus: 'pending',
      ...(notes ? { notes } : {}),
    });
    if (!updated) throw errors.notFound('Demande de retour non trouvée', 'RETURN_NOT_FOUND');

    logger.info('Return approved', { returnId, orderId: current.orderId, refundAmount: current.refundAmount });
    return byId(returnId) as Promise<ReturnRow>;
  }

  /** Rejeter un retour avec un motif obligatoire (traçabilité). */
  async rejectReturn(returnId: string, rejectionReason: string, approvedBy: string): Promise<ReturnRow> {
    const current = await requireReturn(returnId);
    if (current.status !== 'requested') {
      throw errors.badRequest('Seules les demandes en attente peuvent être rejetées', 'INVALID_STATUS');
    }

    await updateRows<ReturnRow>('returns', { id: returnId }, {
      status: 'rejected',
      rejectionReason: rejectionReason || 'Non précisé',
      approvedBy,
      approvedAt: new Date().toISOString(),
    });

    logger.info('Return rejected', { returnId, orderId: current.orderId });
    return byId(returnId) as Promise<ReturnRow>;
  }

  /** Marquer un retour comme reçu (le client a renvoyé le produit). */
  async markAsReceived(returnId: string): Promise<ReturnRow> {
    const current = await requireReturn(returnId);
    if (!['in_transit', 'approved'].includes(current.status)) {
      throw errors.badRequest(
        'Seuls les retours en transit peuvent être marqués comme reçus',
        'INVALID_STATUS',
      );
    }

    await updateRows<ReturnRow>('returns', { id: returnId }, {
      status: 'received',
      receivedAt: new Date().toISOString(),
    });
    logger.info('Return marked as received', { returnId, orderId: current.orderId });
    return byId(returnId) as Promise<ReturnRow>;
  }

  /** Clôturer un retour reçu (remboursement traité). */
  async completeReturn(returnId: string): Promise<ReturnRow> {
    const current = await requireReturn(returnId);
    if (current.status !== 'received') {
      throw errors.badRequest('Seuls les retours reçus peuvent être complétés', 'INVALID_STATUS');
    }

    await updateRows<ReturnRow>('returns', { id: returnId }, {
      status: 'completed',
      completedAt: new Date().toISOString(),
      refundStatus: 'processed',
    });
    logger.info('Return completed', { returnId, orderId: current.orderId });
    return byId(returnId) as Promise<ReturnRow>;
  }

  /** Statistiques agrégées pour le back-office. */
  async getReturnStats(): Promise<{
    totalReturns: number;
    pendingReturns: number;
    approvedReturns: number;
    rejectedReturns: number;
    totalRefundAmount: number;
    returnsByReason: Record<string, number>;
  }> {
    const rows = await selectRows<ReturnRow>('returns', { limit: 5000 });

    const count = (status: ReturnStatus) => rows.filter((row) => row.status === status).length;
    const returnsByReason: Record<string, number> = {};
    for (const row of rows) {
      returnsByReason[row.reason] = (returnsByReason[row.reason] || 0) + 1;
    }

    return {
      totalReturns: rows.length,
      pendingReturns: count('requested'),
      approvedReturns: count('approved'),
      rejectedReturns: count('rejected'),
      totalRefundAmount: Math.round(
        rows
          .filter((row) => row.status !== 'rejected')
          .reduce((sum, row) => sum + asNumber(row.refundAmount), 0) * 1000,
      ) / 1000,
      returnsByReason,
    };
  }
}

export const returnService = new ReturnService();
