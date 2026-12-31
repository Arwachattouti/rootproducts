import express from 'express';
import { getCart, updateCart, removeFromCart, removeUnavailableFromCart, clearCart } from '../controllers/CartController';
import { protect } from '../middleware/AuthMiddleware';

const router = express.Router();

router.route('/')
    .get(protect, getCart)
    .post(protect, updateCart)
    .delete(protect, clearCart);

// Deux segments distincts d'un identifiant produit unique.
router.delete('/items/unavailable', protect, removeUnavailableFromCart);

router.route('/:productId')
    .delete(protect, removeFromCart);

export default router;