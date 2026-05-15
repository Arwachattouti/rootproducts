import { Request } from 'express';

/**
 * Interface pour les paramètres de pagination
 */
export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

/**
 * Interface pour la réponse paginée
 */
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

/**
 * Extraire et valider les paramètres de pagination depuis req.query
 *
 * Usage:
 * const pagination = getPaginationParams(req);
 * const orders = await Order.find()
 *   .skip(pagination.skip)
 *   .limit(pagination.limit);
 */
export const getPaginationParams = (req: Request): PaginationParams => {
  let page = parseInt(req.query.page as string) || 1;
  let limit = parseInt(req.query.limit as string) || 20;

  // Valider les valeurs
  page = Math.max(1, page); // Min 1
  limit = Math.min(100, Math.max(1, limit)); // Min 1, Max 100

  const skip = (page - 1) * limit;

  return { page, limit, skip };
};

/**
 * Formater la réponse paginée
 *
 * Usage:
 * const orders = await Order.find().skip(skip).limit(limit);
 * const total = await Order.countDocuments();
 * res.json(formatPaginatedResponse(orders, total, page, limit));
 */
export const formatPaginatedResponse = <T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResponse<T> => {
  const pages = Math.ceil(total / limit);

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      pages,
      hasNextPage: page < pages,
      hasPreviousPage: page > 1,
    },
  };
};

/**
 * Middleware pour ajouter les infos de pagination au request
 *
 * Usage:
 * router.get('/orders', paginationMiddleware, (req, res) => {
 *   const { page, limit, skip } = (req as any).pagination;
 * });
 */
export const paginationMiddleware = (req: any, res: any, next: any) => {
  req.pagination = getPaginationParams(req);
  next();
};
