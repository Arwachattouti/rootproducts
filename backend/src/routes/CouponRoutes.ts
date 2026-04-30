import express from 'express';
import {
  createCoupon,
  getCoupons,
  deleteCoupon,
  validateCoupon,
} from '../controllers/CouponController';
import { protect, admin } from '../middleware/AuthMiddleware';

const router = express.Router();

router.route('/')
  .post(protect, admin, createCoupon)
  .get(protect, admin, getCoupons);

router.post('/validate', validateCoupon); // Can be called during checkout

router.route('/:id')
  .delete(protect, admin, deleteCoupon);

export default router;
