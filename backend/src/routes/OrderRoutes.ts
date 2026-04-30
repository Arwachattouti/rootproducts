import express from 'express';
import {
    createOrder,
    getUserOrders,
    getOrderById,
    getAllOrders,
    updateOrderStatus,
    deleteOrder,
    getAdminStats
} from '../controllers/OrderController';
import { protect, admin } from '../middleware/AuthMiddleware';

const router = express.Router();

// ===== ROUTES UTILISATEUR (Authentifiées) =====
router.route('/').post(protect, createOrder);
router.route('/myorders').get(protect, getUserOrders);
router.route('/:id').get(protect, getOrderById);

// ===== ROUTES ADMIN (Authentifiées + Admin Check) =====
router.route('/').get(protect, admin, getAllOrders);
router.route('/stats').get(protect, admin, getAdminStats);
router.route('/:id/status').put(protect, admin, updateOrderStatus);
router.route('/:id').delete(protect, admin, deleteOrder);

export default router;