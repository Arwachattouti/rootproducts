import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError, ZodIssue } from 'zod';
import { logger } from '../utils/logger';

/**
 * Middleware pour valider le request body avec un schéma Zod
 *
 * Usage dans les routes:
 * router.post('/register',
 *   validateBody(registerSchema),
 *   registerUser
 * );
 */
export const validateBody = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const validation = schema.safeParse(req.body);

    if (!validation.success) {
      const errors = validation.error.issues.map((err: ZodIssue) => ({
        path: err.path.join('.'),
        message: err.message,
        code: (err as any).code,
      }));

      logger.warn('Validation error in request body', {
        path: req.path,
        method: req.method,
        errors,
        ip: req.ip,
      });

      return res.status(400).json({
        success: false,
        message: 'Données invalides',
        code: 'VALIDATION_ERROR',
        errors,
      });
    }

    // Attacher les données validées au request
    (req as any).validatedBody = validation.data;
    next();
  };
};

/**
 * Middleware pour valider les query parameters
 *
 * Usage:
 * router.get('/search', validateQuery(searchSchema), search);
 */
export const validateQuery = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const validation = schema.safeParse(req.query);

    if (!validation.success) {
      const errors = validation.error.issues.map((err: ZodIssue) => ({
        path: err.path.join('.'),
        message: err.message,
      }));

      return res.status(400).json({
        success: false,
        message: 'Paramètres invalides',
        code: 'VALIDATION_ERROR',
        errors,
      });
    }

    (req as any).validatedQuery = validation.data;
    next();
  };
};

/**
 * Middleware pour valider les params URL (/:id, etc.)
 */
export const validateParams = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const validation = schema.safeParse(req.params);

    if (!validation.success) {
      const errors = validation.error.issues.map((err: ZodIssue) => ({
        path: err.path.join('.'),
        message: err.message,
      }));

      return res.status(400).json({
        success: false,
        message: 'Paramètres d\'URL invalides',
        code: 'VALIDATION_ERROR',
        errors,
      });
    }

    (req as any).validatedParams = validation.data;
    next();
  };
};

/**
 * Fonction helper pour valider et retourner les données
 * Utiliser dans les contrôleurs
 *
 * Usage:
 * const { data, error } = await validate(registerSchema, req.body);
 * if (error) return res.status(400).json(error);
 */
export const validate = async (schema: ZodSchema, data: unknown) => {
  const validation = schema.safeParse(data);

    if (!validation.success) {
    return {
      data: null,
      error: {
        success: false,
        message: 'Données invalides',
        code: 'VALIDATION_ERROR',
        errors: validation.error.issues.map((err: ZodIssue) => ({
          path: err.path.join('.'),
          message: err.message,
        })),
      },
    };
  }

  return {
    data: validation.data,
    error: null,
  };
};

/**
 * Sanitizer pour les données de sortie (retrait des secrets)
 */
export const sanitizeOutput = (data: any, fieldsToRemove: string[] = []): any => {
  const defaultRemove = ['password', '__v', 'refreshToken'];
  const removeFields = [...defaultRemove, ...fieldsToRemove];

  if (Array.isArray(data)) {
    return data.map(item => sanitizeOutput(item, fieldsToRemove));
  }

  if (typeof data === 'object' && data !== null) {
    const sanitized: any = {};
    for (const [key, value] of Object.entries(data)) {
      if (!removeFields.includes(key)) {
        sanitized[key] = sanitizeOutput(value, fieldsToRemove);
      }
    }
    return sanitized;
  }

  return data;
};

/**
 * Middleware global pour valider Content-Type
 */
export const validateContentType = (req: Request, res: Response, next: NextFunction) => {
  // Skip pour GET requests
  if (req.method === 'GET') {
    return next();
  }

  const contentType = req.get('content-type');

  if (!contentType) {
    return res.status(400).json({
      success: false,
      message: 'Content-Type header required',
      code: 'MISSING_CONTENT_TYPE',
    });
  }

  if (!contentType.includes('application/json')) {
    return res.status(415).json({
      success: false,
      message: 'Content-Type must be application/json',
      code: 'INVALID_CONTENT_TYPE',
    });
  }

  next();
};
