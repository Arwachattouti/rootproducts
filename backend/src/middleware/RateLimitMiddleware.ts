import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { Request, Response } from 'express';
import { logger } from '../utils/logger';

/**
 * Store pour persist les rate limits entre requêtes
 * En production, utiliser Redis pour shared state entre serveurs
 */
const createStore = () => {
  const store = new Map<string, { count: number; resetTime: number }>();

  return {
    incr: (key: string) => {
      const now = Date.now();
      let entry = store.get(key);

      if (!entry || now > entry.resetTime) {
        entry = { count: 0, resetTime: now + 15 * 60 * 1000 }; // 15 min window
      }

      entry.count++;
      store.set(key, entry);
      return entry.count;
    },

    decrement: (key: string) => {
      const entry = store.get(key);
      if (entry && entry.count > 0) {
        entry.count--;
      }
    },

    resetKey: (key: string) => {
      store.delete(key);
    },

    // Cleanup every hour
    cleanup: () => {
      const now = Date.now();
      for (const [key, entry] of store.entries()) {
        if (now > entry.resetTime) {
          store.delete(key);
        }
      }
    },
  };
};

const memoryStore = createStore();
setInterval(() => memoryStore.cleanup(), 60 * 60 * 1000);

/**
 * Clé de limitation par IP, **conforme IPv6**.
 *
 * `express-rate-limit` v7+ refuse un `keyGenerator` qui lit une IP sans passer
 * par `ipKeyGenerator` : sans regroupement par sous-réseau IPv6 (/56), un
 * client disposant d'un bloc d'adresses contourne la limite en changeant
 * d'adresse à chaque requête. La version précédente lisait directement
 * `x-forwarded-for` : les limiteurs de connexion, d'inscription et de mot de
 * passe étaient donc signalés en erreur par la bibliothèque.
 *
 * `req.ip` est fiable ici parce que le serveur déclare ses proxies de confiance
 * (`app.set('trust proxy', …)` dans `server.ts`).
 */
const ipKey = (req: Request): string => {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  return ipKeyGenerator(ip);
};

// ============================================
// RATE LIMITERS - À appliquer sur les routes
// ============================================

/**
 * Limiter STRICT pour login (5 tentatives/15min)
 * Prévient brute force sur les mots de passe
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 5, // 5 requêtes maximum
  message: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.',
  statusCode: 429,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => {
    // Ne pas limiter les utilisateurs déjà loggés (test en cas de refresh)
    return !!(req.cookies?.jwt);
  },
  keyGenerator: (req: Request) => {
    // Limiter par IP + email pour éviter les faux positifs
    const email = req.body?.email || '';
    const ip = ipKey(req);
    return `login:${ip}:${email}`;
  },
  handler: (req: Request, res: Response) => {
    logger.warn('Login rate limit reached', {
      ip: req.ip,
      email: req.body?.email,
      timestamp: new Date(),
    });
    res.status(429).send('Trop de tentatives de connexion. Réessayez dans 15 minutes.');
  },
});

/**
 * Limiter pour l'enregistrement (3 inscriptions/heure par IP)
 * Prévient spam d'inscriptions
 */
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 heure
  limit: 3, // 3 inscriptions max par heure
  message: 'Trop d\'inscriptions depuis cette adresse. Réessayez dans 1 heure.',
  statusCode: 429,
  standardHeaders: true,
  skipSuccessfulRequests: true, // Ne pas compter les inscriptions réussies
  keyGenerator: (req: Request) => {
    const ip = ipKey(req);
    return `register:${ip}`;
  },
});

/**
 * Limiter pour "forgot password" (3 tentatives/30min)
 * Prévient d'être spammé par des demandes de reset
 */
export const forgotPasswordLimiter = rateLimit({
  windowMs: 30 * 60 * 1000, // 30 minutes
  limit: 3,
  message: 'Trop de demandes de réinitialisation. Réessayez dans 30 minutes.',
  statusCode: 429,
  keyGenerator: (req: Request) => {
    const email = req.body?.email || '';
    const ip = ipKey(req);
    return `forgot:${ip}:${email}`;
  },
});

/**
 * Limiter pour les requêtes API générales (100 requêtes/15min)
 * Appliqué à tous les endpoints par défaut
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 100, // 100 requêtes par IP
  message: 'Trop de requêtes. Veuillez réessayer plus tard.',
  statusCode: 429,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    const ip = ipKey(req);
    return `api:${ip}`;
  },
});

/**
 * Limiter ULTRA-STRICT pour les opérations sensibles
 * Like: Delete account, Transfer money, etc.
 */
export const sensitiveOperationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 heure
  limit: 3,
  message: 'Trop de tentatives. Veuillez réessayer dans 1 heure.',
  statusCode: 429,
  keyGenerator: (req: Request) => {
    const userId = (req as any).user?._id || ipKey(req);
    return `sensitive:${userId}`;
  },
});

/**
 * Limiter pour les recherches/filtres (50 requêtes/min)
 * Prévient le scraping du catalogue
 */
export const searchLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 50,
  message: 'Trop de recherches. Ralentissez.',
  statusCode: 429,
  skipSuccessfulRequests: false,
  keyGenerator: (req: Request) => {
    const ip = ipKey(req);
    return `search:${ip}`;
  },
});

/**
 * Créer un limiter personnalisé pour admin operations
 */
export const createAdminLimiter = (action: string, limit: number = 30) => {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    message: `Trop de ${action}. Réessayez plus tard.`,
    statusCode: 429,
    keyGenerator: (req: Request) => {
      const adminId = (req as any).user?._id || ipKey(req);
      return `admin:${action}:${adminId}`;
    },
  });
};

// Export pour utilisation dans les routes
export const rateLimiters = {
  login: loginLimiter,
  register: registerLimiter,
  forgotPassword: forgotPasswordLimiter,
  api: apiLimiter,
  sensitiveOperation: sensitiveOperationLimiter,
  search: searchLimiter,
  admin: (action: string, limit?: number) => createAdminLimiter(action, limit),
};
