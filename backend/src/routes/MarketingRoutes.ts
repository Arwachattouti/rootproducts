import express from 'express';
import { getMarketingStats, upsertMarketingData } from '../controllers/MarketingController';
import { protect, admin } from '../middleware/AuthMiddleware';

const router = express.Router();

// F-02 (audit Phase 1) : métriques marketing = admin uniquement (lecture et écriture).
router.get('/', protect, admin, getMarketingStats);
router.post('/', protect, admin, upsertMarketingData);

export default router;
