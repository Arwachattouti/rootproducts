import express from 'express';
import {
    createOrder,
    getUserOrders,
    getOrderById,
    getAllOrders,
    updateOrderStatus,
    getOrderStatusHistory,
    deleteOrder,
    getOrderInvoice,
} from '../controllers/OrderController';
import { protect, admin } from '../middleware/AuthMiddleware';
import {
    getAdminDashboardStats,
    getAdminAnalytics,
    getAdminInventoryAlerts,
    acknowledgeInventoryAlert,
    getAdminCustomerInsights,
} from '../controllers/AdminController';
import { asyncHandler } from '../middleware/AsyncHandler';
import { rateLimiters } from '../middleware/RateLimitMiddleware';

const router = express.Router();

/**
 * Routes de récupération des commandes
 */

// Récupérer ses propres commandes
router.get('/myorders', protect, asyncHandler(getUserOrders));

// Récupérer les stats (admin) — même contrat que /admin/dashboard/stats
router.get('/stats', protect, admin, asyncHandler(getAdminDashboardStats));

// --- Back-office : contrats exploités par le tableau de bord (données réelles) ---
router.get('/admin/dashboard/stats', protect, admin, asyncHandler(getAdminDashboardStats));
router.get('/admin/analytics', protect, admin, asyncHandler(getAdminAnalytics));
router.get('/admin/customers', protect, admin, asyncHandler(getAdminCustomerInsights));
router.get('/admin/inventory/alerts', protect, admin, asyncHandler(getAdminInventoryAlerts));
router.post('/admin/inventory/alerts/:id/acknowledge', protect, admin, asyncHandler(acknowledgeInventoryAlert));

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
// P2-5 : journal des changements de statut d'une commande.
router.get('/:id/history', protect, asyncHandler(getOrderStatusHistory));

// Récupérer la facture
router.get('/:id/invoice', protect, asyncHandler(getOrderInvoice));

// Supprimer une commande (admin, opération sensible)
router.delete('/:id', protect, admin, rateLimiters.sensitiveOperation, asyncHandler(deleteOrder));

export default router;