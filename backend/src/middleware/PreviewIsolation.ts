import { NextFunction, Request, Response } from 'express';

/**
 * Les déploiements Vercel de cette branche servent uniquement à la simulation.
 * Ils ne doivent jamais utiliser les identifiants de la base ou de l'e-mail de
 * production, même si Vercel a hérité de variables d'environnement communes.
 * L'application de prévisualisation intercepte les appels API dans le navigateur.
 */
export const isIsolatedPreview = (host: string | undefined): boolean => {
  if (process.env.ISOLATED_PREVIEW === 'true' || process.env.VERCEL_ENV === 'preview') return true;
  if (process.env.VERCEL_ENV === 'production') return false;

  // Défense en profondeur si les variables système Vercel ne sont pas exposées.
  // L'URL de production publique existante reste utilisable sans changement.
  const hostname = (host || '').split(':')[0].toLowerCase();
  return process.env.NODE_ENV === 'production' && hostname.endsWith('.vercel.app') && hostname !== 'rootproducts.vercel.app';
};

export const previewIsolation = (req: Request, res: Response, next: NextFunction): void => {
  if (isIsolatedPreview(req.headers.host)) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(503).json({
      success: false,
      code: 'ISOLATED_PREVIEW',
      message: 'Ce service est indisponible dans l’aperçu en lecture seule.',
    });
    return;
  }
  next();
};
