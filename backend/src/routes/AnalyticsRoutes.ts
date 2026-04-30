import express from 'express';
import { getAnalyticsSummary, getRealTimeVisitors, getTopPages } from '../controllers/AnalyticsController';
import { protect, admin } from '../middleware/AuthMiddleware';

const router = express.Router();

// Apply auth and admin middleware to all analytics routes
router.use(protect, admin);

router.get('/summary', getAnalyticsSummary);
router.get('/realtime', getRealTimeVisitors);
router.get('/pages', getTopPages);

export default router;
