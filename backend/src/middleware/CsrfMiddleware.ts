import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { logger } from '../utils/logger';

/**
 * Simple CSRF protection sans librairie externe
 * Utilise le pattern Double Submit Cookie
 */

const CSRF_TOKEN_LENGTH = 32;
const CSRF_COOKIE_NAME = 'csrf-token';
const CSRF_HEADER_NAME = 'x-csrf-token';

/**
 * Générer un token CSRF aléatoire
 */
export const generateCsrfToken = (): string => {
  return crypto.randomBytes(CSRF_TOKEN_LENGTH).toString('hex');
};

/**
 * Middleware pour générer et envoyer un token CSRF
 * À appliquer sur les GET / et les pages qui ont besoin du token
 */
export const csrfTokenMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Générer un nouveau token à chaque requête (par sécurité)
  const token = generateCsrfToken();

  // Envoyer dans un cookie httpOnly + secure
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false, // Doit être accessible au JS pour l'envoyer dans le header
    secure: process.env.NODE_ENV === 'production', // HTTPS en prod
    sameSite: 'strict',
    maxAge: 60 * 60 * 1000, // 1 heure
  });

  // Attacher au response locals pour utiliser dans les templates
  res.locals.csrfToken = token;

  // Pour les APIs JSON, envoyer aussi en JSON
  if (req.path.startsWith('/api')) {
    res.json({
      csrfToken: token,
      message: 'CSRF token generated'
    });
    return;
  }

  next();
};

/**
 * Middleware pour VÉRIFIER le token CSRF
 * À appliquer sur POST/PUT/DELETE
 */
export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
  // Passer les GET, HEAD, OPTIONS (safe methods)
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  // Les requêtes publiques sans session ne sont pas exposées au CSRF par cookie.
  // Les routes authentifiées utilisent le cookie JWT et sont vérifiées ci-dessous.
  if (!req.cookies?.jwt) return next();

  // La connexion / inscription établit la session : aucun cookie CSRF ne peut
  // exister au préalable, exiger le double-submit bloquerait tout login.
  const publicAuthPaths = ['/users/login', '/users/register', '/users/forgot-password', '/users/reset-password'];
  const requestPath = req.originalUrl.split('?')[0].replace(/^\/api/, '');
  if (publicAuthPaths.includes(requestPath)) return next();

  // Récupérer le token du cookie
  const cookieToken = req.cookies[CSRF_COOKIE_NAME];

  if (!cookieToken) {
    logger.warn('CSRF protection: Missing cookie token', {
      ip: req.ip,
      path: req.path,
      method: req.method,
    });
    return res.status(403).json({
      success: false,
      message: 'Token CSRF manquant',
      code: 'CSRF_TOKEN_MISSING'
    });
  }

  // Récupérer le token du header
  const headerToken = req.get(CSRF_HEADER_NAME) || req.body?._csrf;

  if (!headerToken) {
    logger.warn('CSRF protection: Missing header token', {
      ip: req.ip,
      path: req.path,
      method: req.method,
    });
    return res.status(403).json({
      success: false,
      message: 'Token CSRF manquant dans la requête',
      code: 'CSRF_TOKEN_MISSING'
    });
  }

  // Vérifier que les tokens correspondent (constant time comparison)
  if (!timingSafeEqual(cookieToken, headerToken)) {
    logger.error('CSRF protection: Token mismatch', {
      ip: req.ip,
      path: req.path,
      method: req.method,
    });
    return res.status(403).json({
      success: false,
      message: 'Token CSRF invalide',
      code: 'CSRF_TOKEN_INVALID'
    });
  }

  // Token valide, continuer
  logger.debug('CSRF protection: Token verified', {
    path: req.path,
    method: req.method,
  });

  next();
};

/**
 * Comparaison timing-safe pour éviter timing attacks
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/**
 * Endpoint pour récupérer un token CSRF
 * À utiliser côté frontend
 *
 * Usage frontend:
 * const res = await fetch('/api/v1/csrf-token');
 * const { csrfToken } = await res.json();
 *
 * Puis inclure dans les requêtes POST/PUT/DELETE:
 * fetch('/api/v1/orders', {
 *   method: 'POST',
 *   headers: { 'X-CSRF-Token': csrfToken },
 *   body: JSON.stringify(data)
 * })
 */
export const getCsrfToken = (req: Request, res: Response) => {
  const existing = req.cookies?.[CSRF_COOKIE_NAME];
  const validExisting = typeof existing === 'string' && /^[0-9a-f]{64}$/i.test(existing);
  // Ne pas remplacer le cookie à chaque requête : des écritures simultanées
  // doivent pouvoir utiliser le même jeton pendant sa durée de vie.
  const token = validExisting ? existing : generateCsrfToken();

  if (!validExisting) res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 60 * 60 * 1000,
  });

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    success: true,
    csrfToken: token,
  });
};
