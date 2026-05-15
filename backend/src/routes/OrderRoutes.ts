import express from 'express';
import {
    createOrder,
    getUserOrders,
    getOrderById,
    getAllOrders,
    updateOrderStatus,
    deleteOrder,
    getAdminStats,
    getOrderInvoice,
} from '../controllers/OrderController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';
import { rateLimiters } from '../middleware/RateLimitMiddleware';

const router = express.Router();

/**
 * Routes de récupération des commandes
 */

// Récupérer ses propres commandes
router.get('/myorders', protect, asyncHandler(getUserOrders));

// Récupérer les stats (admin)
router.get('/stats', protect, admin, asyncHandler(getAdminStats));

/**
 * Routes CRUD principales
 */

// Créer une commande / Récupérer toutes les commandes (admin)
router.post('/', protect, rateLimiters.api, asyncHandler(createOrder));
router.get('/', protect, admin, asyncHandler(getAllOrders));

/**
 * Routes spécifiques par ID
 */

// Récupérer une commande par ID
router.get('/:id', protect, asyncHandler(getOrderById));

// Mettre à jour le statut (admin)
router.put('/:id/status', protect, admin, asyncHandler(updateOrderStatus));

// Récupérer la facture
router.get('/:id/invoice', protect, asyncHandler(getOrderInvoice));

// Supprimer une commande (admin, opération sensible)
router.delete('/:id', protect, admin, rateLimiters.sensitiveOperation, asyncHandler(deleteOrder));

export default router;