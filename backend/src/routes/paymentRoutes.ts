import express from 'express';
import { createPaymeePayment, receivePaymeeWebhook, verifyPaymeePayment } from '../controllers/paymentController';
import { protect } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';

const router = express.Router();

router.post('/paymee', protect, asyncHandler(createPaymeePayment));
router.post('/paymee/webhook', asyncHandler(receivePaymeeWebhook));
router.get('/verify/:token', protect, asyncHandler(verifyPaymeePayment));

export default router;
