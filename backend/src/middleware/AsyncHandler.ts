import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { getRequestContext } from './RequestLoggingMiddleware';

/**
 * Middleware wrapper pour capturer les erreurs async automatiquement
 * Élimine le besoin de try/catch dans chaque contrôleur
 *
 * Usage:
 * router.post('/orders', protect, asyncHandler(createOrder));
 *
 * Au lieu de:
 * router.post('/orders', protect, async (req, res) => {
 *   try { ... } catch (error) { ... }
 * });
 */

type AsyncController = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<any>;

export const asyncHandler = (fn: AsyncController) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch((error: any) => {
      // Structured details are captured in Vercel Function Logs; never include
      // request bodies, cookies, authorization headers, or secret values.
      const statusCode = error?.statusCode || error?.status || 500;
      logger.error('Async controller failed', {
        requestId: getRequestContext()?.requestId,
        vercelRequestId: getRequestContext()?.vercelRequestId,
        controller: fn.name || 'anonymous',
        path: req.path,
        method: req.method,
        statusCode,
        errorName: error?.name || 'Error',
        errorCode: error?.code,
        errorMessage: error?.message || 'Unknown error',
        stack: error?.stack,
      });

      // Si la réponse a déjà commencé, passer à Express error handler
      if (res.headersSent) {
        return next(error);
      }

      // Déterminer le status code approprié
      const message = error.message || 'Erreur interne du serveur';

      // Envoyer la réponse d'erreur
      res.status(statusCode).json({
        success: false,
        message,
        code: error.code || 'INTERNAL_SERVER_ERROR',
        requestId: getRequestContext()?.requestId,
        ...(process.env.NODE_ENV !== 'production' && { stack: error.stack }),
      });
    });
  };
};

/**
 * Error factory pour créer des erreurs avec code et status
 */
export class AppError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode: number = 500, code: string = 'ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

/**
 * Erreurs courantes pré-configurées
 */
export const errors = {
  badRequest: (message: string, code = 'BAD_REQUEST') =>
    new AppError(message, 400, code),

  unauthorized: (message: string = 'Non authentifié', code = 'UNAUTHORIZED') =>
    new AppError(message, 401, code),

  forbidden: (message: string = 'Accès refusé', code = 'FORBIDDEN') =>
    new AppError(message, 403, code),

  notFound: (message: string = 'Non trouvé', code = 'NOT_FOUND') =>
    new AppError(message, 404, code),

  conflict: (message: string, code = 'CONFLICT') =>
    new AppError(message, 409, code),

  unprocessable: (message: string, code = 'UNPROCESSABLE_ENTITY') =>
    new AppError(message, 422, code),

  tooManyRequests: (message: string = 'Trop de requêtes', code = 'RATE_LIMIT') =>
    new AppError(message, 429, code),

  internalServer: (message: string = 'Erreur serveur', code = 'INTERNAL_ERROR') =>
    new AppError(message, 500, code),
};
