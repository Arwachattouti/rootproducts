import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { ZodIssue } from 'zod';
import generateToken from '../utils/generateToken';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import { validateRegister, validateLogin, validateUpdateProfile } from '../validations/UserValidation';
import { logger } from '../utils/logger';
import { deleteRows, insertRow, selectOne, selectRows, updateRows } from '../db/supabaseRest';
import { sendPasswordResetEmail } from '../utils/emailService';
import { getRouteParam } from '../utils/RouteParams';

const sanitizeUser = (user: any) => {
    if (!user) return user;
    const { passwordHash, resetPasswordTokenHash, resetPasswordExpiresAt, ...safeUser } = user;
    return safeUser;
};

export const requestPasswordReset = async (req: Request, res: Response): Promise<void> => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ success: false, message: 'Adresse e-mail invalide.' });
        return;
    }
    const genericResponse = { success: true, message: 'Si un compte correspond à cette adresse, un lien de réinitialisation sera envoyé.' };
    const user = await selectOne('app_users', { email }, 'id,email');
    if (user) {
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        await updateRows('app_users', { id: user._id }, { resetPasswordTokenHash: tokenHash, resetPasswordExpiresAt: expiresAt });
        const frontendUrl = process.env.FRONTEND_URL;
        if (frontendUrl) {
            const resetUrl = frontendUrl.replace(/\/$/, '') + '/reset-password?email=' + encodeURIComponent(email) + '&token=' + encodeURIComponent(rawToken);
            if (!await sendPasswordResetEmail(email, resetUrl)) {
                await updateRows('app_users', { id: user._id }, { resetPasswordTokenHash: null, resetPasswordExpiresAt: null });
            }
        } else {
            await updateRows('app_users', { id: user._id }, { resetPasswordTokenHash: null, resetPasswordExpiresAt: null });
        }
    }
    res.status(200).json(genericResponse);
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
    const { email, token, password } = req.body || {};
    if (typeof email !== 'string' || typeof token !== 'string' || typeof password !== 'string' || password.length < 8 || password.length > 128) {
        res.status(400).json({ success: false, message: 'Données invalides. Le mot de passe doit contenir au moins 8 caractères.' });
        return;
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await selectOne('app_users', {
        email: email.trim().toLowerCase(),
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpiresAt: { operator: 'gt', value: new Date().toISOString() },
    });
    if (!user) {
        res.status(400).json({ success: false, message: 'Lien invalide ou expiré. Demandez un nouveau lien.' });
        return;
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await updateRows('app_users', { id: user._id }, {
        passwordHash,
        resetPasswordTokenHash: null,
        resetPasswordExpiresAt: null,
    });
    res.status(200).json({ success: true, message: 'Votre mot de passe a été modifié. Vous pouvez vous connecter.' });
};

export const registerUser = async (req: Request, res: Response): Promise<void> => {
    const validation = validateRegister(req.body);
    if (!validation.success) {
        const errors = validation.error.issues.map((err: ZodIssue) => ({ field: err.path.join('.'), message: err.message }));
        res.status(400).json({ success: false, message: 'Données d’enregistrement invalides', errors });
        return;
    }
    const { firstName, lastName, email, password } = validation.data;
    try {
        if (await selectOne('app_users', { email }, 'id')) {
            res.status(409).json({ success: false, message: 'Un utilisateur avec cet email existe déjà.', code: 'USER_ALREADY_EXISTS' });
            return;
        }
        const passwordHash = await bcrypt.hash(password, 12);
        const user = await insertRow('app_users', { firstName, lastName, email, passwordHash });
        generateToken(res, user._id);
        logger.info('User registered successfully', { userId: user._id });
        // `user` à la racine : c'est l'objet que le store Redux utilise tel quel.
        res.status(201).json({ ...sanitizeUser(user), success: true, message: 'Enregistrement réussi', user: sanitizeUser(user) });
    } catch (error: any) {
        const duplicate = error.status === 409 || error.code === '23505';
        res.status(duplicate ? 409 : 500).json({
            success: false,
            message: duplicate ? 'Cet email est déjà utilisé' : 'Erreur lors de l’enregistrement',
            code: duplicate ? 'DUPLICATE_EMAIL' : 'REGISTRATION_ERROR',
        });
    }
};

export const loginUser = async (req: Request, res: Response): Promise<void> => {
    const validation = validateLogin(req.body);
    if (!validation.success) {
        const errors = validation.error.issues.map((err: ZodIssue) => ({ field: err.path.join('.'), message: err.message }));
        res.status(400).json({ success: false, message: 'Email ou mot de passe invalide', errors });
        return;
    }
    const { email, password } = validation.data;
    try {
        const user = await selectOne('app_users', { email });
        if (!user || !await bcrypt.compare(password, user.passwordHash)) {
            res.status(401).json({ success: false, message: 'Email ou mot de passe invalide', code: 'INVALID_CREDENTIALS' });
            return;
        }
        if (!user.isActive) {
            res.status(403).json({ success: false, message: 'Compte désactivé', code: 'ACCOUNT_DISABLED' });
            return;
        }
        const updated = (await updateRows('app_users', { id: user._id }, { lastLogin: new Date().toISOString() }))[0] || user;
        generateToken(res, user._id);
        // `user` à la racine : sinon le store Redux stockerait l'enveloppe { success, message, user }
        // et `isAuthenticated` serait vrai avec un utilisateur sans rôle → /admin inaccessible.
        res.status(200).json({ ...sanitizeUser(updated), success: true, message: 'Connexion réussie', user: sanitizeUser(updated) });
    } catch {
        res.status(500).json({ success: false, message: 'Erreur lors de la connexion', code: 'LOGIN_ERROR' });
    }
};

export const logoutUser = (_req: Request, res: Response) => {
    res.cookie('jwt', '', { httpOnly: true, expires: new Date(0), secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
    res.status(200).json({ message: 'Déconnecté avec succès.' });
};

export const getUserProfile = async (req: AuthenticatedRequest, res: Response) => {
    if (req.user) return res.status(200).json(sanitizeUser(req.user));
    return res.status(404).json({ message: 'Utilisateur non trouvé.' });
};

export const updateUserProfile = async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) return res.status(404).json({ message: 'Utilisateur non trouvé.' });
    const validation = validateUpdateProfile(req.body);
    if (!validation.success) return res.status(400).json({ success: false, message: 'Données de profil invalides', errors: validation.error.issues });
    const data = validation.data;
    // Le formulaire n'offre pas de vérification du mot de passe actuel ni de
    // confirmation de nouvelle adresse. Ne pas modifier ces identifiants par
    // cette route en attendant des parcours vérifiés de bout en bout.
    if (data.password) {
        return res.status(400).json({ success: false, code: 'PASSWORD_CHANGE_UNAVAILABLE', message: 'Utilisez la demande de réinitialisation pour modifier votre mot de passe.' });
    }
    if (data.email !== undefined && data.email !== String(req.user.email || '').trim().toLowerCase()) {
        return res.status(400).json({ success: false, code: 'EMAIL_CHANGE_UNAVAILABLE', message: 'La modification de l’adresse e-mail n’est pas disponible ici. Contactez la boutique.' });
    }
    const changes: Record<string, any> = {};
    if (data.firstName !== undefined) changes.firstName = data.firstName;
    if (data.lastName !== undefined) changes.lastName = data.lastName;
    if (data.phone !== undefined) changes.phone = data.phone;
    if (data.address !== undefined) changes.address = { ...(req.user.address || {}), ...data.address };
    if (Object.keys(changes).length === 0) return res.status(200).json(sanitizeUser(req.user));
    try {
        const updated = (await updateRows('app_users', { id: req.user._id }, changes))[0];
        if (!updated) return res.status(404).json({ message: 'Utilisateur non trouvé.' });
        return res.status(200).json(sanitizeUser(updated));
    } catch (error: any) {
        return res.status(error.status === 409 ? 409 : 500).json({ message: 'Erreur lors de la mise à jour du profil.' });
    }
};

export const getUsers = async (_req: Request, res: Response) => {
    try {
        const users = await selectRows('app_users', { filters: { role: 'customer' }, order: 'created_at.desc', limit: 1000, select: 'id,email,first_name,last_name,phone,role,is_active,last_login,address,created_at,updated_at' });
        return res.status(200).json(users);
    } catch {
        return res.status(500).json({ message: 'Impossible de récupérer la liste des clients pour le moment.' });
    }
};

export const deleteUser = async (req: Request, res: Response) => {
    const id = getRouteParam(req, 'id');
    try {
        const user = await selectOne('app_users', { id }, 'id,role');
        if (!user) return res.status(404).json({ message: 'Utilisateur non trouvé.' });
        if (user.role === 'admin') return res.status(400).json({ message: 'Impossible de supprimer un compte administrateur.' });
        await deleteRows('app_users', { id });
        return res.status(200).json({ message: 'Utilisateur supprimé avec succès.' });
    } catch {
        return res.status(500).json({ message: 'Erreur lors de la suppression.' });
    }
};

export const getUserById = async (req: AuthenticatedRequest, res: Response) => {
    const id = getRouteParam(req, 'id');
    // F-01 (audit Phase 1) : seul le propriétaire ou un admin peut lire un profil.
    if (!req.user || (String(req.user._id) !== id && req.user.role !== 'admin')) {
        return res.status(403).json({ message: 'Accès refusé.' });
    }
    try {
        const user = await selectOne('app_users', { id }, 'id,email,first_name,last_name,phone,role,is_active,last_login,address,created_at,updated_at');
        if (user) return res.status(200).json(user);
        return res.status(404).json({ message: 'Utilisateur non trouvé.' });
    } catch {
        return res.status(500).json({ message: 'Erreur serveur.' });
    }
};

export const updateUser = async (req: Request, res: Response) => {
    const id = getRouteParam(req, 'id');
    try {
        const allowed = ['firstName', 'lastName', 'email', 'role', 'isActive'];
        const changes = Object.fromEntries(Object.entries(req.body || {}).filter(([key]) => allowed.includes(key)));
        if (changes.role && !['admin', 'customer'].includes(changes.role as string)) return res.status(400).json({ message: 'Rôle invalide.' });
        const user = (await updateRows('app_users', { id }, changes))[0];
        if (!user) return res.status(404).json({ message: 'Utilisateur non trouvé.' });
        return res.status(200).json(sanitizeUser(user));
    } catch {
        return res.status(500).json({ message: 'Erreur lors de la mise à jour.' });
    }
};

export const trackPage = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const path = typeof req.body?.path === 'string' ? req.body.path.slice(0, 500) : '';
        if (!req.user || !path) return res.status(400).json({ message: 'Données manquantes.' });
        const history = [...(req.user.navigationHistory || []), { path, timestamp: new Date().toISOString() }].slice(-50);
        await updateRows('app_users', { id: req.user._id }, { navigationHistory: history });
        return res.status(200).json({ message: 'Navigation enregistrée.' });
    } catch {
        return res.status(500).json({ message: 'Erreur de tracking.' });
    }
};

export const trackVisit = async (req: Request, res: Response) => {
    try {
        const { visitorId, path } = req.body || {};
        if (typeof visitorId !== 'string' || typeof path !== 'string' || !visitorId || !path) {
            return res.status(400).json({ message: 'visitorId et path requis.' });
        }
        await insertRow('visits', { visitorId: visitorId.slice(0, 128), path: path.slice(0, 500) });
        return res.status(200).json({ message: 'Visite enregistrée.' });
    } catch {
        return res.status(500).json({ message: 'Erreur de tracking visite.' });
    }
};