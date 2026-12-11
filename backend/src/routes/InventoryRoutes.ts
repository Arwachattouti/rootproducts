import express from 'express';
import { getAdminInventoryAlerts, acknowledgeInventoryAlert } from '../controllers/AdminController';
import { getLowStockProducts } from '../controllers/ProductController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';

/**
 * Inventaire (admin). Les données viennent de Supabase via AdminController :
 * l'ancienne implémentation Mongoose n'était branchée sur aucune base en
 * production et renvoyait systématiquement une erreur.
 *
 * Cette route est conservée pour les clients existants ; elle est aussi
 * accessible via `/api/orders/admin/inventory/...`.
 */
const router = express.Router();

router.use(protect, admin);

router.get('/alerts', asyncHandler(getAdminInventoryAlerts));
router.patch('/alerts/:id/acknowledge', asyncHandler(acknowledgeInventoryAlert));
router.get('/low-stock', asyncHandler(getLowStockProducts));

export default router;
