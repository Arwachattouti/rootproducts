import express from 'express';
import {
  createReview,
  getReviewEligibility,
  getMyReviews,
  listReviews,
  moderateReview,
  getPendingReviewCount,
} from '../controllers/ReviewController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';
import { rateLimiters } from '../middleware/RateLimitMiddleware';

/**
 * Avis clients vérifiés (P0-4).
 *
 * Toutes les routes qui écrivent sont protégées par `protect` **et** par une
 * limitation de débit : un compte compromis ne peut pas noyer la file de
 * modération.
 *
 * L'ordre des routes compte : `/moderation` et `/mine` sont déclarés avant
 * `/:productId`, sinon Express les interpréterait comme des identifiants.
 */
const router = express.Router();

// --- Modération (admin) ---
router.get('/moderation', protect, admin, asyncHandler(listReviews));
router.get('/moderation/pending-count', protect, admin, asyncHandler(getPendingReviewCount));
router.put('/moderation/:id', protect, admin, asyncHandler(moderateReview));

// --- Côté client ---
router.get('/mine', protect, asyncHandler(getMyReviews));
router.get('/eligibility/:productId', protect, asyncHandler(getReviewEligibility));
router.post('/:productId', protect, rateLimiters.api, asyncHandler(createReview));

export default router;
