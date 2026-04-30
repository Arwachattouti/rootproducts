import express from 'express';
import {
    getBlogs,
    getBlogById,
    createBlog,
    updateBlog,
    deleteBlog
} from '../controllers/BlogController';
import { protect, admin } from '../middleware/AuthMiddleware';

const router = express.Router();

/**
 * @description Routes pour l'ensemble des articles
 * GET /api/blogs -> Récupérer tous les articles (Public)
 * POST /api/blogs -> Créer un nouvel article (Admin)
 */
router.route('/')
    .get(getBlogs)
    .post(protect, admin, createBlog);

/**
 * @description Routes pour un article spécifique via son ID
 * GET /api/blogs/:id -> Récupérer les détails d'un article (Public)
 * PUT /api/blogs/:id -> Mettre à jour un article (Admin)
 * DELETE /api/blogs/:id -> Supprimer un article (Admin)
 */
router.route('/:id')
    .get(getBlogById)
    .put(protect, admin, updateBlog)
    .delete(protect, admin, deleteBlog);

export default router;