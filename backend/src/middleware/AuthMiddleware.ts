import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { selectOne } from '../db/supabaseRest';
import { logger } from '../utils/logger';

export interface AuthenticatedRequest extends Request {
    user?: Record<string, any> & { _id: string };
}

const protect = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
        const token = req.cookies?.jwt;
        if (!token) {
            return res.status(401).json({ success: false, message: 'Non authentifié. Veuillez vous connecter.', code: 'MISSING_AUTH_TOKEN' });
        }

        let decoded: any;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { userId: string };
        } catch (jwtError: any) {
            const expired = jwtError.name === 'TokenExpiredError';
            return res.status(401).json({
                success: false,
                message: expired ? 'Votre session a expiré. Veuillez vous reconnecter.' : 'Token invalide',
                code: expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
            });
        }

        const user = await selectOne('app_users', { id: decoded.userId },
            'id,email,first_name,last_name,phone,role,is_active,last_login,address,navigation_history,acquisition_source,created_at,updated_at');
        if (!user) return res.status(401).json({ success: false, message: 'Utilisateur non trouvé', code: 'USER_NOT_FOUND' });
        if (!user.isActive) return res.status(403).json({ success: false, message: 'Compte désactivé', code: 'ACCOUNT_DISABLED' });

        req.user = user as Record<string, any> & { _id: string };
        return next();
    } catch (error: any) {
        logger.error('Auth middleware error', { error: error.message, ip: req.ip, path: req.path });
        return res.status(500).json({ success: false, message: 'Erreur d’authentification', code: 'AUTH_ERROR' });
    }
};

const admin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Non authentifié', code: 'NOT_AUTHENTICATED' });
    if (req.user.role !== 'admin') {
        logger.warn('Non-admin user attempted admin operation', { userId: req.user._id, userRole: req.user.role, ip: req.ip, path: req.path });
        return res.status(403).json({ success: false, message: 'Accès refusé. Privilèges administrateur requis.', code: 'FORBIDDEN_INSUFFICIENT_PERMISSIONS' });
    }
    return next();
};

export { protect, admin };