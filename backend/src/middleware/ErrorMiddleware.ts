import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { getRequestContext } from './RequestLoggingMiddleware';

/** @desc Captures errors not handled by a route-specific wrapper. */
const errorHandler = (err: any, req: Request, res: Response, _next: NextFunction) => {
    const statusCode = Number(err?.statusCode || err?.status) || (res.statusCode === 200 ? 500 : res.statusCode);
    const context = getRequestContext();

    logger.error('Unhandled Express error', {
        requestId: context?.requestId,
        vercelRequestId: context?.vercelRequestId,
        method: req.method,
        path: req.path,
        statusCode,
        errorName: err?.name || 'Error',
        errorCode: err?.code,
        errorMessage: err?.message || 'Unknown error',
        stack: err?.stack,
    });

    if (res.headersSent) return;
    res.status(statusCode).json({
        success: false,
        message: err?.message || 'Erreur interne du serveur.',
        code: err?.code || 'INTERNAL_SERVER_ERROR',
        requestId: context?.requestId,
        ...(process.env.NODE_ENV !== 'production' && { stack: err?.stack }),
    });
};

/** @desc Reports an unmatched route as a structured 404. */
const notFound = (req: Request, res: Response, next: NextFunction) => {
    const error = new Error(`Route non trouvée - ${req.originalUrl}`);
    res.status(404);
    next(error);
};

export { errorHandler, notFound };
