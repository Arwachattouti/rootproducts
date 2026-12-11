import express from 'express';
import { subscribeNewsletter, unsubscribeNewsletter } from '../controllers/NewsletterController';
import { contactMessageLimiter } from '../middleware/ContactRateLimitMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';

const router = express.Router();

// C-08 : inscription publique à la newsletter (rate-limitée comme le contact)
router.post('/', contactMessageLimiter, asyncHandler(subscribeNewsletter));

// P1-12 : désinscription réelle. `GET` pour qu'un lien d'e-mail fonctionne
// d'un simple clic, sans JavaScript ni formulaire.
router.get('/unsubscribe', asyncHandler(unsubscribeNewsletter));
router.post('/unsubscribe', asyncHandler(unsubscribeNewsletter));

export default router;
