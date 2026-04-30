import express from 'express';
import { 
    getProducts, 
    getProductById, 
    createProduct, 
    updateProduct, 
    deleteProduct,
    updateExistingProducts,
    createProductReview
} from '../controllers/ProductController';
import { protect} from '../middleware/AuthMiddleware';

const router = express.Router();

router.route('/')
    .get(getProducts)
    .post(protect, createProduct);

router.route('/seed')
    .put(protect,  updateExistingProducts);

router.route('/:id')
    .get(getProductById)
    .put(protect, updateProduct)
    .delete(protect, deleteProduct);

router.route('/:id/reviews')
    .post(protect, createProductReview);

export default router;