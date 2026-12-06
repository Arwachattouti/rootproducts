// src/routes/UserRoutes.ts

import express from 'express';
import {
    registerUser, deleteUser,
    loginUser, getUsers, getUserById, updateUser,
    logoutUser, getUserProfile, updateUserProfile,
    trackPage, trackVisit, requestPasswordReset, resetPassword
} from '../controllers/UserController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { rateLimiters } from '../middleware/RateLimitMiddleware';
import { validateContentType } from '../middleware/ValidationMiddleware';

const router = express.Router();

// Middleware global pour valider Content-Type sur POST/PUT/DELETE
router.use(validateContentType);

/**
 * Routes d'authentification
 * Rate limited pour sécurité contre brute force
 */
router.post('/register', rateLimiters.register, registerUser);
router.post('/login', rateLimiters.login, loginUser);
router.post('/forgot-password', rateLimiters.forgotPassword, requestPasswordReset);
router.post('/reset-password', rateLimiters.forgotPassword, resetPassword);
router.post('/logout', logoutUser);

/**
 * Routes de profil utilisateur
 */
router.get('/profile', protect, getUserProfile);
router.put('/profile', protect, updateUserProfile);

/**
 * Routes de tracking
 */
router.post('/track', protect, trackPage);
router.post('/track-visit', trackVisit);

/**
 * Routes admin - récupérer tous les utilisateurs
 */
router.get('/', protect, admin, getUsers);

/**
 * Routes spécifiques utilisateur (par ID)
 */
router.get('/:id', protect, getUserById);
router.put('/:id', protect, admin, updateUser);
router.delete('/:id', protect, admin, rateLimiters.sensitiveOperation, deleteUser);

export default router;
