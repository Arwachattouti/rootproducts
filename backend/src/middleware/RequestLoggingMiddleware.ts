import { randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger';

interface RequestContext {
  requestId: string;
  vercelRequestId?: string;
}

const requestContext = new AsyncLocalStorage<RequestContext>();

/** Request correlation id, available to downstream async code and DB logs. */
export const getRequestContext = (): RequestContext | undefined => requestContext.getStore();

/**
 * Adds a safe correlation id to every response and structured API access logs.
 * Never logs query strings, request bodies, cookies, or authorization headers.
 */
export const requestLogging = (req: Request, res: Response, next: NextFunction): void => {
  const requestId = randomUUID();
  const rawVercelId = req.get('x-vercel-id');
  const vercelRequestId = rawVercelId && rawVercelId.length <= 200 ? rawVercelId : undefined;
  const startedAt = Date.now();
  const context: RequestContext = { requestId, ...(vercelRequestId ? { vercelRequestId } : {}) };

  res.setHeader('X-Request-Id', requestId);
  requestContext.run(context, () => {
    res.on('finish', () => {
      if (!req.path.startsWith('/api/')) return;
      logger.info('API request completed', {
        ...context,
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs: Date.now() - startedAt,
      });
    });
    next();
  });
};
