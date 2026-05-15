import express from 'express';
import {
  createReturnRequest,
  getMyReturns,
  getAllReturns,
  approveReturn,
  rejectReturn,
  markReturnAsReceived,
  completeReturn,
  getReturnStats,
} from '../controllers/ReturnController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';

const router = express.Router();

/**
 * Customer Routes
 */

// POST /api/v1/returns/:orderId - Create return request
router.post(
  '/:orderId',
  protect,
  asyncHandler(createReturnRequest)
);

// GET /api/v1/returns/my-returns - Get my returns
router.get('/my-returns', protect, asyncHandler(getMyReturns));

/**
 * Admin Routes
 */

// GET /api/v1/returns - Get all returns
router.get('/', protect, admin, asyncHandler(getAllReturns));

// GET /api/v1/returns/stats - Return statistics
router.get('/stats', protect, admin, asyncHandler(getReturnStats));

// PUT /api/v1/returns/:id/approve - Approve return
router.put('/:id/approve', protect, admin, asyncHandler(approveReturn));

// PUT /api/v1/returns/:id/reject - Reject return
router.put('/:id/reject', protect, admin, asyncHandler(rejectReturn));

// PATCH /api/v1/returns/:id/mark-received - Mark as received
router.patch(
  '/:id/mark-received',
  protect,
  admin,
  asyncHandler(markReturnAsReceived)
);

// PATCH /api/v1/returns/:id/complete - Complete return
router.patch(
  '/:id/complete',
  protect,
  admin,
  asyncHandler(completeReturn)
);

export default router;
