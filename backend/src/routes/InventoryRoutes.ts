import express from 'express';
import {
  getInventoryAlerts,
  getInventoryStats,
  getLowStockProducts,
  getOutOfStockProducts,
  acknowledgeAlert,
  resolveAlert,
  setAlertThreshold,
} from '../controllers/InventoryController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';

const router = express.Router();

/**
 * Inventory Management Routes (Admin Only)
 */

// GET /api/v1/inventory/alerts - List all unacknowledged alerts
router.get('/alerts', protect, admin, asyncHandler(getInventoryAlerts));

// GET /api/v1/inventory/stats - Inventory statistics
router.get('/stats', protect, admin, asyncHandler(getInventoryStats));

// GET /api/v1/inventory/low-stock - Low stock products
router.get('/low-stock', protect, admin, asyncHandler(getLowStockProducts));

// GET /api/v1/inventory/out-of-stock - Out of stock products
router.get('/out-of-stock', protect, admin, asyncHandler(getOutOfStockProducts));

// PATCH /api/v1/inventory/alerts/:id/acknowledge - Acknowledge an alert
router.patch(
  '/alerts/:id/acknowledge',
  protect,
  admin,
  asyncHandler(acknowledgeAlert)
);

// PATCH /api/v1/inventory/alerts/:id/resolve - Resolve an alert
router.patch('/alerts/:id/resolve', protect, admin, asyncHandler(resolveAlert));

// PUT /api/v1/inventory/products/:id/threshold - Set alert threshold
router.put(
  '/products/:id/threshold',
  protect,
  admin,
  asyncHandler(setAlertThreshold)
);

export default router;
