import { Request, Response } from 'express';
import { deleteRows, insertRow, selectOne, selectRows, updateRows } from '../db/supabaseRest';
import { getRouteParam } from '../utils/RouteParams';

export const getBlogs = async (req: Request, res: Response) => {
  try {
    const blogs = await selectRows('blog_posts', { filters: { isPublished: true }, order: 'published_at.desc', limit: 1000 });
    res.json(blogs);
  } catch (error) {
    res.status(500).json({ message: "Erreur lors de la récupération des articles" });
  }
};
export const getBlogById = async (req: Request, res: Response) => {
  const id = getRouteParam(req, 'id');
  try {
    const blog = await selectOne('blog_posts', { id });

    // F-03 (audit Phase 1) : un brouillon n'est visible que par un admin connecté.
    const requesterRole = (req as any).user?.role;
    if (blog && (!blog.isPublished && requesterRole !== 'admin')) {
      return res.status(404).json({ message: "Article non trouvé" });
    }

    if (blog) {
      res.json(blog);
    } else {
      res.status(404).json({ message: "Article non trouvé" });
    }
  } catch (error) {
    // Gestion de l'erreur si l'ID n'est pas au format valide (CastError)
    res.status(400).json({ message: "Format d'ID invalide" });
  }
};
export const createBlog = async (req: Request, res: Response) => {
  try {
    const savedBlog = await insertRow('blog_posts', {
      title: req.body.title,
      category: req.body.category,
      author: req.body.author,
      publishedAt: req.body.date || new Date(),
      readTime: req.body.readTime,
      image: req.body.image,
      excerpt: req.body.excerpt,
      content: req.body.content || '',
      tags: req.body.tags || [],
      isPublished: req.body.isPublished ?? true,
    });
    res.status(201).json(savedBlog);
  } catch (error) {
    res.status(400).json({ message: "Données invalides" });
  }
};
export const updateBlog = async (req: Request, res: Response) => {
  const id = getRouteParam(req, 'id');
  try {
    const { title, category, author, readTime, image, excerpt, content, tags } = req.body;

    const updatedBlog = (await updateRows('blog_posts', { id }, {
      title, category, author, readTime, image, excerpt, content, tags,
    }))[0];
    if (updatedBlog) {
      res.json(updatedBlog);
    } else {
      res.status(404).json({ message: "Article non trouvé" });
    }
  } catch (error) {
    res.status(400).json({ message: "Données de mise à jour invalides" });
  }
};
export const deleteBlog = async (req: Request, res: Response) => {
  const id = getRouteParam(req, 'id');
  try {
    const deleted = await deleteRows('blog_posts', { id });
    if (!deleted) return res.status(404).json({ message: 'Article non trouvé' });
    res.json({ message: "Article supprimé avec succès" });
  } catch (error) {
    res.status(404).json({ message: "Article non trouvé" });
  }
};
