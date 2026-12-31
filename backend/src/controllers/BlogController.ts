import { Request, Response } from 'express';
import { deleteRows, insertRow, selectOne, selectRows, updateRows } from '../db/supabaseRest';
import { getRouteParam } from '../utils/RouteParams';

// PostgREST expose published_at sous publishedAt, tandis que les écrans
// historiques attendent date. Préserver les deux sans inventer de date.
const serializeBlog = (blog: Record<string, any>) => ({
  ...blog,
  date: blog.publishedAt ?? blog.date ?? null,
});

export const getBlogs = async (req: Request, res: Response) => {
  try {
    const blogs = await selectRows('blog_posts', { filters: { isPublished: true, isDemo: false }, order: 'published_at.desc', limit: 1000 });
    res.json(blogs.filter((blog) => blog.isPublished === true && blog.isDemo === false).map(serializeBlog));
  } catch (error) {
    res.status(503).json({ message: "Articles temporairement indisponibles." });
  }
};
export const getBlogById = async (req: Request, res: Response) => {
  const id = getRouteParam(req, 'id');
  try {
    const blog = await selectOne('blog_posts', { id });

    // Brouillons et contenus démo ne sont jamais accessibles au public.
    const requesterRole = (req as any).user?.role;
    if (blog && ((blog.isPublished !== true || blog.isDemo !== false) && requesterRole !== 'admin')) {
      return res.status(404).json({ message: "Article non trouvé" });
    }

    if (blog) {
      res.json(serializeBlog(blog));
    } else {
      res.status(404).json({ message: "Article non trouvé" });
    }
  } catch (error) {
    res.status(503).json({ message: "Article temporairement indisponible." });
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
    res.status(201).json(serializeBlog(savedBlog));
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
      res.json(serializeBlog(updatedBlog));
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
