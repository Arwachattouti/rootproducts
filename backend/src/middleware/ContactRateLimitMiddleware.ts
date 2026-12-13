import rateLimit from 'express-rate-limit';

export const contactMessageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de messages envoyés. Réessayez plus tard.' },
});
