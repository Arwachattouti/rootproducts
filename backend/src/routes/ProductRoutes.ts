import express from 'express';
import {
    getProducts,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct,
    updateExistingProducts,
    createProductReview,
    getPopularProducts,
    getFeaturedProducts,
    getCatalogPage,
    getLowStockProducts,
} from '../controllers/ProductController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';
import { searchLimiter } from '../middleware/RateLimitMiddleware';

const router = express.Router();

// Route de recherche (avec rate limiting)
router.get('/popular', searchLimiter, asyncHandler(getPopularProducts));
router.get('/featured', searchLimiter, asyncHandler(getFeaturedProducts));
// Deux segments : ne réserve aucun identifiant produit existant.
router.get('/catalog/search', searchLimiter, asyncHandler(getCatalogPage));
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

// Avis et reviews
router.post('/:id/reviews', protect, asyncHandler(createProductReview));

export default router;