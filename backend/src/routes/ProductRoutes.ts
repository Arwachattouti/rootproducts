import express from 'express';
import {
    getProducts,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct,
    updateExistingProducts,
    getPopularProducts,
    getLowStockProducts,
} from '../controllers/ProductController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';
import { searchLimiter } from '../middleware/RateLimitMiddleware';

const router = express.Router();

// Route de recherche (avec rate limiting)
router.get('/popular', searchLimiter, asyncHandler(getPopularProducts));
router.get('/low-stock', protect, admin, asyncHandler(getLowStockProducts));

// Routes CRUD principales
router.get('/', searchLimiter, asyncHandler(getProducts));
router.post('/', protect, admin, asyncHandler(createProduct));

// Route de seed (données initiales)
router.put('/seed', protect, admin, asyncHandler(updateExistingProducts));

// Routes spécifiques par ID
router.get('/:id', asyncHandler(getProductById));
router.put('/:id', protect, admin, asyncHandler(updateProduct));
router.delete('/:id', protect, admin, asyncHandler(deleteProduct));

// Avis et reviews — RETIRÉS de cette route (P0-4, audit du 6 décembre 2026).
// `POST /api/products/:id/reviews` écrivait dans `products.reviews` sans
// vérifier d'achat, sans modération et sans anti-doublon. Les avis passent
// désormais par `/api/reviews/:productId` (contrôle serveur de la commande
// livrée, statut `pending`, modération). Cette route est supprimée pour qu'il
// n'existe AUCUN chemin d'écriture non contrôlé : un ancien client reçoit 404
// au lieu de publier un faux avis.

export default router;