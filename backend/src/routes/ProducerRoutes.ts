import express from 'express';
import {
  getAdminProducer,
  getAdminProducers,
  getProducerOfProduct,
  getPublicProducer,
  getPublicProducers,
  postProducer,
  putProducer,
  putProducerOfProduct,
  removeProducer,
} from '../controllers/ProducerController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';

const router = express.Router();

/**
 * Routes d'administration — déclarées AVANT les routes publiques
 * pour que /admin/all ne soit pas capté par /:slug.
 */
router.get('/admin/all', protect, admin, asyncHandler(getAdminProducers));
router.get('/admin/:id', protect, admin, asyncHandler(getAdminProducer));
router.post('/', protect, admin, asyncHandler(postProducer));
router.put('/:id', protect, admin, asyncHandler(putProducer));
router.delete('/:id', protect, admin, asyncHandler(removeProducer));

// Rattachement produit ↔ producteur (fiche produit de l'admin).
// Déclaré AVANT /:slug pour ne pas être capté par la route publique.
router.get('/by-product/:productId', asyncHandler(getProducerOfProduct));
router.put('/by-product/:productId', protect, admin, asyncHandler(putProducerOfProduct));

// Routes publiques (producteurs publiés uniquement)
router.get('/', asyncHandler(getPublicProducers));
router.get('/:slug', asyncHandler(getPublicProducer));

export default router;
