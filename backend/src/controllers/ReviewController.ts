import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { errors } from '../middleware/AsyncHandler';
import { getRouteParam } from '../utils/RouteParams';
import { validateCreateReview, validateModerateReview } from '../validations/OrderValidation';
import { reviewService, type ReviewStatus } from '../services/ReviewService';

/**
 * Contrôleurs des avis vérifiés (P0-4 / P0-5).
 *
 * Le contrôle d'achat n'est pas délégué au navigateur : même un appel direct à
 * l'API avec un produit jamais commandé reçoit un 403 explicite.
 */

export const createReview = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  if (!req.user) throw errors.unauthorized();

  const productId = getRouteParam(req, 'productId');
  const validation = validateCreateReview(req.body);
  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: 'Avis invalide',
      errors: validation.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  const { review, message } = await reviewService.createReview({
    userId: String(req.user._id),
    productId,
    rating: validation.data.rating,
    comment: validation.data.comment,
  });

  // 202 : l'avis est enregistré mais pas publié — la modération décide.
  res.status(202).json({ success: true, message, data: review });
};

export const getReviewEligibility = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  if (!req.user) throw errors.unauthorized();
  const productId = getRouteParam(req, 'productId');
  const eligibility = await reviewService.eligibility(String(req.user._id), productId);
  res.status(200).json({ success: true, data: eligibility });
};

export const getMyReviews = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  if (!req.user) throw errors.unauthorized();
  const reviews = await reviewService.listMine(String(req.user._id));
  res.status(200).json({ success: true, data: reviews });
};

/**
 * File de modération. `?status=pending|approved|rejected` filtre ; sans
 * filtre, tous les avis sont renvoyés (les plus anciens d'abord).
 */
export const listReviews = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  const raw = typeof req.query.status === 'string' ? req.query.status : undefined;
  const allowed: ReviewStatus[] = ['pending', 'approved', 'rejected'];
  if (raw && !allowed.includes(raw as ReviewStatus)) {
    throw errors.badRequest('Statut de modération inconnu', 'INVALID_REVIEW_STATUS');
  }
  const reviews = await reviewService.listForModeration(raw as ReviewStatus | undefined);
  res.status(200).json({ success: true, data: reviews });
};

export const getPendingReviewCount = async (
  _req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  res.status(200).json({ success: true, data: { pending: await reviewService.pendingCount() } });
};

export const moderateReview = async (
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> => {
  if (!req.user) throw errors.unauthorized();
  const validation = validateModerateReview(req.body);
  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: 'Décision invalide',
      errors: validation.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  const review = await reviewService.moderate({
    reviewId: getRouteParam(req, 'id'),
    status: validation.data.status,
    rejectionReason: validation.data.rejectionReason,
    moderatorId: String(req.user._id),
  });

  res.status(200).json({
    success: true,
    message:
      validation.data.status === 'approved'
        ? 'Avis publié : la note du produit est recalculée.'
        : 'Avis refusé : il ne sera jamais affiché.',
    data: review,
  });
};
