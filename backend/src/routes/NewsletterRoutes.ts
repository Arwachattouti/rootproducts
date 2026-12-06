import express from 'express';
import { subscribeNewsletter } from '../controllers/NewsletterController';
import { contactMessageLimiter } from '../middleware/ContactRateLimitMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';

const router = express.Router();

// C-08 : inscription publique à la newsletter (rate-limitée comme le contact)
router.post('/', contactMessageLimiter, asyncHandler(subscribeNewsletter));

export default router;
