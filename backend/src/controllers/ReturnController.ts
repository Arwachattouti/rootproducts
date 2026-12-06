import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { returnService } from '../services/ReturnService';
import { errors } from '../middleware/AsyncHandler';
import { logger } from '../utils/logger';
import { getRouteParam } from '../utils/RouteParams';

/**
 * POST /api/v1/returns - Créer une demande de retour (client)
 */
export const createReturnRequest = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw errors.unauthorized();
  }

  const orderId = getRouteParam(req, 'orderId');
  const { reason, description, photos } = req.body;

  // Validation basique
  if (!reason || !description) {
    throw errors.badRequest(
      'Raison et description requises',
      'MISSING_FIELDS'
    );
  }

  if (description.length < 10) {
    throw errors.badRequest(
      'Description must be at least 10 characters',
      'DESCRIPTION_TOO_SHORT'
    );
  }

  const returnRequest = await returnService.createReturnRequest(
    orderId,
    req.user._id.toString(),
    { reason, description, photos }
  );

  res.status(201).json({
    success: true,
    message: 'Return request created',
    data: returnRequest,
  });
};

/**
 * GET /api/v1/returns/my-returns - Obtenir les retours du client
 */
export const getMyReturns = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw errors.unauthorized();
  }

  const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);
  const returns = await returnService.getCustomerReturns(
    req.user._id.toString(),
    limit
  );

  res.status(200).json({
    success: true,
    data: returns,
    count: returns.length,
  });
};

/**
 * GET /api/v1/returns - Obtenir tous les retours (admin)
 */
export const getAllReturns = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
  const status = req.query.status as string;
  const reason = req.query.reason as string;

  const returns = await returnService.getAllReturns(
    {
      status: status && ['requested', 'approved', 'rejected', 'in_transit', 'received', 'completed'].includes(status) ? status : undefined,
      reason: reason && ['defective', 'wrong_item', 'not_as_described', 'changed_mind', 'other'].includes(reason) ? reason : undefined,
    },
    limit
  );

  res.status(200).json({
    success: true,
    data: returns,
    count: returns.length,
  });
};

/**
 * PUT /api/v1/returns/:id/approve - Approuver un retour (admin)
 */
export const approveReturn = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw errors.unauthorized();
  }

  const id = getRouteParam(req, 'id');
  const { notes } = req.body;

  const returnRequest = await returnService.approveReturn(
    id,
    req.user._id.toString(),
    notes
  );

  logger.info('Return approved by admin', {
    returnId: id,
    adminId: req.user._id,
  });

  res.status(200).json({
    success: true,
    message: 'Return approved and refund initiated',
    data: returnRequest,
  });
};

/**
 * PUT /api/v1/returns/:id/reject - Rejeter un retour (admin)
 */
export const rejectReturn = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw errors.unauthorized();
  }

  const id = getRouteParam(req, 'id');
  const { rejectionReason } = req.body;

  if (!rejectionReason) {
    throw errors.badRequest(
      'Rejection reason is required',
      'MISSING_REASON'
    );
  }

  const returnRequest = await returnService.rejectReturn(
    id,
    rejectionReason,
    req.user._id.toString()
  );

  logger.info('Return rejected by admin', {
    returnId: id,
    adminId: req.user._id,
  });

  res.status(200).json({
    success: true,
    message: 'Return rejected',
    data: returnRequest,
  });
};

/**
 * PATCH /api/v1/returns/:id/mark-received - Marquer comme reçu (admin)
 */
export const markReturnAsReceived = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const id = getRouteParam(req, 'id');

  const returnRequest = await returnService.markAsReceived(id);

  logger.info('Return marked as received', { returnId: id });

  res.status(200).json({
    success: true,
    message: 'Return marked as received',
    data: returnRequest,
  });
};

/**
 * PATCH /api/v1/returns/:id/complete - Compléter un retour (admin)
 */
export const completeReturn = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const id = getRouteParam(req, 'id');

  const returnRequest = await returnService.completeReturn(id);

  logger.info('Return completed', { returnId: id });

  res.status(200).json({
    success: true,
    message: 'Return completed',
    data: returnRequest,
  });
};

/**
 * GET /api/v1/returns/stats - Statistiques des retours (admin)
 */
export const getReturnStats = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const stats = await returnService.getReturnStats();

  res.status(200).json({
    success: true,
    data: stats,
  });
};
