import ReturnModel, { IReturn } from '../models/ReturnModel';
import OrderModel from '../models/OrderModel';
import ProductModel from '../models/ProductModel';
import { logger } from '../utils/logger';
import { errors } from '../middleware/AsyncHandler';

/**
 * Return & Refund Service
 * Handles return requests, approvals, and refund processing
 */

export class ReturnService {
  /**
   * Créer une demande de retour par le client
   */
  async createReturnRequest(
    orderId: string,
    userId: string,
    data: {
      reason: 'defective' | 'wrong_item' | 'not_as_described' | 'changed_mind' | 'other';
      description: string;
      photos?: string[];
    }
  ): Promise<IReturn> {
    // Vérifier que la commande existe et appartient au client
    const order = await OrderModel.findById(orderId);
    if (!order) {
      throw errors.notFound('Commande non trouvée', 'ORDER_NOT_FOUND');
    }

    if (order.user.toString() !== userId) {
      throw errors.forbidden('Vous n\'avez pas accès à cette commande');
    }

    // Vérifier que la commande a été livrée
    if (order.status !== 'delivered') {
      throw errors.badRequest(
        'Seules les commandes livrées peuvent être retournées',
        'ORDER_NOT_DELIVERED'
      );
    }

    // Vérifier qu'un retour n'existe pas déjà
    const existingReturn = await ReturnModel.findOne({
      order: orderId as any,
      status: { $in: ['requested', 'approved', 'in_transit'] },
    } as any);

    if (existingReturn) {
      throw errors.conflict(
        'Une demande de retour est déjà en cours pour cette commande',
        'RETURN_ALREADY_EXISTS'
      );
    }

    // Créer la demande de retour
    const returnRequest = new ReturnModel({
      order: orderId,
      user: userId,
      reason: data.reason,
      description: data.description,
      photos: data.photos || [],
      refundAmount: order.total,
      status: 'requested',
    });

    await returnRequest.save();

    logger.info('Return request created', {
      returnId: returnRequest._id,
      orderId,
      userId,
      refundAmount: order.total,
    });

    return returnRequest;
  }

  /**
   * Obtenir toutes les demandes de retour du client
   */
  async getCustomerReturns(
    userId: string,
    limit: number = 10
  ): Promise<IReturn[]> {
    return ReturnModel.find({ user: userId as any } as any)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('order', '_id status total')
      .lean();
  }

  /**
   * Obtenir tous les retours (admin)
   */
  async getAllReturns(
    filter?: {
      status?: string;
      reason?: string;
    },
    limit: number = 50
  ): Promise<IReturn[]> {
    const query: any = {};
    if (filter?.status) query.status = filter.status;
    if (filter?.reason) query.reason = filter.reason;

    return ReturnModel.find(query as any)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('order', '_id status total')
      .populate('user', 'firstName lastName email phone')
      .populate('approvedBy', 'firstName lastName');
  }

  /**
   * Approuver un retour et initier le remboursement
   */
  async approveReturn(
    returnId: string,
    approvedBy: string,
    notes?: string
  ): Promise<IReturn> {
    const returnRequest = await ReturnModel.findById(returnId);
    if (!returnRequest) {
      throw errors.notFound('Demande de retour non trouvée', 'RETURN_NOT_FOUND');
    }

    if (returnRequest.status !== 'requested') {
      throw errors.badRequest(
        'Seules les demandes en attente peuvent être approuvées',
        'INVALID_STATUS'
      );
    }

    // Mettre à jour le statut
    returnRequest.status = 'approved';
    returnRequest.approvedBy = approvedBy as any;
    returnRequest.approvedAt = new Date();
    if (notes) returnRequest.notes = notes;
    returnRequest.refundStatus = 'pending';

    await returnRequest.save();

    logger.info('Return approved', {
      returnId,
      orderId: returnRequest.order,
      refundAmount: returnRequest.refundAmount,
    });

    // TODO: Déclencher le remboursement (processRefund)
    // this.processRefundAsync(returnRequest).catch(...);

    return returnRequest;
  }

  /**
   * Rejeter un retour
   */
  async rejectReturn(
    returnId: string,
    rejectionReason: string,
    approvedBy: string
  ): Promise<IReturn> {
    const returnRequest = await ReturnModel.findById(returnId);
    if (!returnRequest) {
      throw errors.notFound('Demande de retour non trouvée', 'RETURN_NOT_FOUND');
    }

    if (returnRequest.status !== 'requested') {
      throw errors.badRequest(
        'Seules les demandes en attente peuvent être rejetées',
        'INVALID_STATUS'
      );
    }

    returnRequest.status = 'rejected';
    returnRequest.rejectionReason = rejectionReason;
    returnRequest.approvedBy = approvedBy as any;
    returnRequest.approvedAt = new Date();

    await returnRequest.save();

    logger.info('Return rejected', {
      returnId,
      orderId: returnRequest.order,
    });

    return returnRequest;
  }

  /**
   * Marquer un retour comme reçu
   */
  async markAsReceived(returnId: string): Promise<IReturn> {
    const returnRequest = await ReturnModel.findById(returnId);
    if (!returnRequest) {
      throw errors.notFound('Demande de retour non trouvée', 'RETURN_NOT_FOUND');
    }

    if (returnRequest.status !== 'in_transit') {
      throw errors.badRequest(
        'Seuls les retours en transit peuvent être marqués comme reçus',
        'INVALID_STATUS'
      );
    }

    returnRequest.status = 'received';
    returnRequest.receivedAt = new Date();

    await returnRequest.save();

    logger.info('Return marked as received', {
      returnId,
      orderId: returnRequest.order,
    });

    // TODO: Restaurer le stock du produit
    // this.restoreStockAsync(returnRequest).catch(...);

    return returnRequest;
  }

  /**
   * Compléter un retour
   */
  async completeReturn(returnId: string): Promise<IReturn> {
    const returnRequest = await ReturnModel.findById(returnId);
    if (!returnRequest) {
      throw errors.notFound('Demande de retour non trouvée', 'RETURN_NOT_FOUND');
    }

    if (returnRequest.status !== 'received') {
      throw errors.badRequest(
        'Seuls les retours reçus peuvent être complétés',
        'INVALID_STATUS'
      );
    }

    returnRequest.status = 'completed';
    returnRequest.completedAt = new Date();

    await returnRequest.save();

    logger.info('Return completed', {
      returnId,
      orderId: returnRequest.order,
    });

    return returnRequest;
  }

  /**
   * Obtenir les statistiques des retours (admin)
   */
  async getReturnStats(): Promise<{
    totalReturns: number;
    pendingReturns: number;
    approvedReturns: number;
    rejectedReturns: number;
    totalRefundAmount: number;
    returnsByReason: Record<string, number>;
  }> {
    const [total, pending, approved, rejected, byReason] = await Promise.all([
      ReturnModel.countDocuments(),
      ReturnModel.countDocuments({ status: 'requested' }),
      ReturnModel.countDocuments({ status: 'approved' }),
      ReturnModel.countDocuments({ status: 'rejected' }),
      ReturnModel.aggregate([
        {
          $group: {
            _id: '$reason',
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const totalRefundAmount = await ReturnModel.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: '$refundAmount' },
        },
      },
    ]);

    const reasonCounts: Record<string, number> = {};
    for (const item of byReason) {
      reasonCounts[item._id] = item.count;
    }

    return {
      totalReturns: total,
      pendingReturns: pending,
      approvedReturns: approved,
      rejectedReturns: rejected,
      totalRefundAmount: totalRefundAmount[0]?.total || 0,
      returnsByReason: reasonCounts,
    };
  }
}

export const returnService = new ReturnService();
