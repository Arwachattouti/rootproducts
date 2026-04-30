import express from 'express';
import { getMarketingStats, upsertMarketingData } from '../controllers/MarketingController';
import { protect } from '../middleware/AuthMiddleware';

const router = express.Router();

router.get('/', protect, getMarketingStats);
router.post('/', protect, upsertMarketingData);

export default router;
