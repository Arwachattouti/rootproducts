import { Request, Response } from 'express';
import { isIsolatedPreview } from '../middleware/PreviewIsolation';
import { readPreviewCatalog } from '../services/PreviewCatalogService';

/** Unique exception en aperçu : lecture du catalogue déjà public, sans identifiants. */
export const getPreviewPublicCatalog = async (req: Request, res: Response): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isIsolatedPreview(req.headers.host)) {
    res.status(404).json({ code: 'NOT_FOUND', message: 'Page introuvable.' });
    return;
  }
  // Express traite normalement HEAD comme GET : ne pas lancer de lecture pour HEAD.
  if (req.method !== 'GET') {
    res.status(405).json({ code: 'METHOD_NOT_ALLOWED', message: 'Lecture seule.' });
    return;
  }
  if (req.originalUrl !== '/api/preview-catalog') {
    res.status(400).json({ code: 'PREVIEW_CATALOG_INVALID_REQUEST', message: 'Requête invalide.' });
    return;
  }
  try {
    res.status(200).json(await readPreviewCatalog());
  } catch {
    // Pas d'URL, d'en-tête ou de détail d'erreur du fournisseur dans la réponse.
    res.status(503).json({ code: 'PREVIEW_CATALOG_UNAVAILABLE', message: 'Le catalogue public est temporairement indisponible.' });
  }
};
