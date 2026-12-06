import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { inventoryService } from '../services/InventoryService';
import { errors } from '../middleware/AsyncHandler';
import InventoryAlertModel from '../models/InventoryAlertModel';
import { logger } from '../utils/logger';
import { getRouteParam } from '../utils/RouteParams';

/**
 * GET /api/v1/inventory/alerts - Récupérer les alertes (admin)
 */
export const getInventoryAlerts = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
  const severity = req.query.severity as string;

  let alerts;
  if (severity && ['low', 'medium', 'high'].includes(severity)) {
    alerts = await inventoryService.getAlertsBySeverity(
      severity as 'low' | 'medium' | 'high'
    );
  } else {
    alerts = await inventoryService.getUnacknowledgedAlerts(limit);
  }

  res.status(200).json({
    success: true,
    data: alerts,
    count: alerts.length,
  });
};

/**
 * GET /api/v1/inventory/stats - Statistiques d'inventaire (admin)
 */
export const getInventoryStats = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const stats = await inventoryService.getInventoryStats();

  res.status(200).json({
    success: true,
    data: stats,
  });
};

/**
 * GET /api/v1/inventory/low-stock - Produits en stock faible (admin)
 */
export const getLowStockProducts = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const threshold = parseInt(req.query.threshold as string) || 10;
  const products = await inventoryService.getLowStockProducts(threshold);

  res.status(200).json({
    success: true,
    data: products,
    count: products.length,
  });
};

/**
 * GET /api/v1/inventory/out-of-stock - Produits en rupture de stock (admin)
 */
export const getOutOfStockProducts = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const products = await inventoryService.getOutOfStockProducts();

  res.status(200).json({
    success: true,
    data: products,
    count: products.length,
  });
};

/**
 * PATCH /api/v1/inventory/alerts/:id/acknowledge - Marquer une alerte comme traitée (admin)
 */
export const acknowledgeAlert = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  if (!req.user) {
    throw errors.unauthorized();
  }

  const id = getRouteParam(req, 'id');
  const { notes } = req.body;

  const alert = await inventoryService.acknowledgeAlert(
    id,
    req.user._id.toString(),
    notes
  );

  if (!alert) {
    throw errors.notFound('Alerte non trouvée', 'ALERT_NOT_FOUND');
  }

  logger.info('Inventory alert acknowledged', {
    alertId: id,
    userId: req.user._id,
  });

  res.status(200).json({
    success: true,
    message: 'Alerte marquée comme traitée',
    data: alert,
  });
};

/**
 * PATCH /api/v1/inventory/alerts/:id/resolve - Résoudre une alerte (admin)
 */
export const resolveAlert = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const id = getRouteParam(req, 'id');

  const alert = await inventoryService.resolveAlert(id);

  if (!alert) {
    throw errors.notFound('Alerte non trouvée', 'ALERT_NOT_FOUND');
  }

  logger.info('Inventory alert resolved', { alertId: id });

  res.status(200).json({
    success: true,
    message: 'Alerte résolue',
    data: alert,
  });
};

/**
 * PUT /api/v1/products/:id/set-alert-threshold - Configurer le seuil d'alerte (admin)
 */
export const setAlertThreshold = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  const id = getRouteParam(req, 'id');
  const { alertThreshold } = req.body;

  if (typeof alertThreshold !== 'number' || alertThreshold < 0) {
    throw errors.badRequest(
      'Alert threshold must be a non-negative number',
      'INVALID_THRESHOLD'
    );
  }

  // Import ProductModel here to avoid circular dependency
  const ProductModel = require('../models/ProductModel').default;

  const product = await ProductModel.findByIdAndUpdate(
    id,
    { alertThreshold },
    { new: true }
  );

  if (!product) {
    throw errors.notFound('Product not found', 'PRODUCT_NOT_FOUND');
  }

  logger.info('Alert threshold updated', { productId: id, alertThreshold });

  res.status(200).json({
    success: true,
    message: 'Alert threshold updated',
    data: product,
  });
};
