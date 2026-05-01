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

// ===== ROUTES SPÉCIFIQUES (avant les wildcards) =====
router.route('/myorders').get(protect, getUserOrders);
router.route('/stats').get(protect, admin, getAdminStats);

// ===== ROUTES COLLECTION (/) =====
router.route('/')
    .post(protect, createOrder)
    .get(protect, admin, getAllOrders);

// ===== ROUTES ITEM (/:id) - APRÈS les routes spécifiques =====
router.route('/:id')
    .get(protect, getOrderById)
    .delete(protect, admin, deleteOrder);

// ===== ROUTES ITEM SPÉCIFIQUES =====
router.route('/:id/status')
    .put(protect, admin, updateOrderStatus);

export default router;