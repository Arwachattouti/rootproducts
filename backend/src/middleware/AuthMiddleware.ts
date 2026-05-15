// src/middleware/AuthMiddleware.ts

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import UserModel, { IUser } from '../models/UserModel';
import { logger } from '../utils/logger';

// Étend l'interface Request d'Express pour y ajouter l'utilisateur
interface AuthenticatedRequest extends Request {
    user?: IUser;
}

/**
 * Middleware pour protéger les routes contre les accès non-authentifiés
 * Vérifie le JWT token dans les cookies
 */
const protect = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
        // 1. Lire le JWT depuis le cookie
        const token = req.cookies.jwt;

        if (!token) {
            logger.debug('No JWT token in cookies', {
                ip: req.ip,
                path: req.path,
            });
            return res.status(401).json({
                success: false,
                message: 'Non authentifié. Veuillez vous connecter.',
                code: 'MISSING_AUTH_TOKEN'
            });
        }

        // 2. Vérifier et décoder le Token
        let decoded: any;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { userId: string };
        } catch (jwtError: any) {
            logger.warn('JWT verification failed', {
                error: jwtError.message,
                ip: req.ip,
                path: req.path,
            });

            // Différencier les types d'erreur JWT
            if (jwtError.name === 'TokenExpiredError') {
                return res.status(401).json({
                    success: false,
                    message: 'Votre session a expiré. Veuillez vous reconnecter.',
                    code: 'TOKEN_EXPIRED'
                });
            }

            return res.status(401).json({
                success: false,
                message: 'Token invalide',
                code: 'INVALID_TOKEN'
            });
        }

        // 3. Trouver l'utilisateur (exclure le mot de passe)
        const user = await UserModel.findById(decoded.userId).select('-password');

        if (!user) {
            logger.warn('User not found for valid token', {
                userId: decoded.userId,
                ip: req.ip,
            });
            return res.status(401).json({
                success: false,
                message: 'Utilisateur non trouvé',
                code: 'USER_NOT_FOUND'
            });
        }

        // Vérifier que l'utilisateur est actif
        if (!user.isActive) {
            logger.warn('Inactive user attempted access', {
                userId: user._id,
                ip: req.ip,
            });
            return res.status(403).json({
                success: false,
                message: 'Compte désactivé',
                code: 'ACCOUNT_DISABLED'
            });
        }

        // 4. Attacher l'utilisateur à la requête
        req.user = user;
        next();

    } catch (error: any) {
        logger.error('Auth middleware error', {
            error: error.message,
            ip: req.ip,
            path: req.path,
        });

        res.status(500).json({
            success: false,
            message: 'Erreur d\'authentification',
            code: 'AUTH_ERROR'
        });
    }
};

/**
 * Middleware pour restreindre l'accès aux administrateurs uniquement
 */
const admin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Non authentifié',
            code: 'NOT_AUTHENTICATED'
        });
    }

    if (req.user.role !== 'admin') {
        logger.warn('Non-admin user attempted admin operation', {
            userId: req.user._id,
            userRole: req.user.role,
            ip: req.ip,
            path: req.path,
        });

        return res.status(403).json({
            success: false,
            message: 'Accès refusé. Privilèges administrateur requis.',
            code: 'FORBIDDEN_INSUFFICIENT_PERMISSIONS'
        });
    }

    next();
};

export { protect, admin, AuthenticatedRequest };