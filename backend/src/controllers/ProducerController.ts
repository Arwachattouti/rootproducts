import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import {
  createProducer,
  deleteProducer,
  getProducerById,
  getPublishedProducerBySlug,
  getProducerForProduct,
  listAllProducers,
  listPublishedProducers,
  ProducerError,
  setProducerForProduct,
  updateProducer,
} from '../services/ProducerService';
import { getRouteParam } from '../utils/RouteParams';
import { logger } from '../utils/logger';

const handleError = (res: Response, error: any) => {
  if (error instanceof ProducerError) {
    res.status(error.statusCode).json({ success: false, message: error.message, code: error.code });
    return;
  }
  logger.error('Producer route failed', { error: error?.message });
  res.status(500).json({ success: false, message: 'Erreur lors du traitement de la demande.' });
};

/** GET /api/producers — annuaire public (publiés uniquement). */
export const getPublicProducers = async (_req: Request, res: Response): Promise<void> => {
  try {
    const producers = await listPublishedProducers();
    res.status(200).json({ success: true, data: producers, count: producers.length });
  } catch (error) {
    handleError(res, error);
  }
};

/** GET /api/producers/:slug — portrait public. */
export const getPublicProducer = async (req: Request, res: Response): Promise<void> => {
  try {
    const producer = await getPublishedProducerBySlug(getRouteParam(req, 'slug'));
    if (!producer) {
      res.status(404).json({ success: false, message: 'Producteur introuvable.', code: 'PRODUCER_NOT_FOUND' });
      return;
    }
    res.status(200).json({ success: true, data: producer });
  } catch (error) {
    handleError(res, error);
  }
};

/** GET /api/producers/by-product/:productId — lien « Produit par … ». */
export const getProducerOfProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const producer = await getProducerForProduct(getRouteParam(req, 'productId'));
    res.status(200).json({ success: true, data: producer });
  } catch (error) {
    handleError(res, error);
  }
};

/** PUT /api/producers/by-product/:productId — rattacher/détacher depuis la fiche produit. */
export const putProducerOfProduct = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const raw = req.body?.producerId;
    if (raw !== null && raw !== undefined && typeof raw !== 'string') {
      res.status(400).json({ success: false, message: 'producerId doit être une chaîne ou null.' });
      return;
    }
    const producerId = raw === null || raw === undefined || raw === '' ? null : String(raw).trim();
    const link = await setProducerForProduct(getRouteParam(req, 'productId'), producerId);
    res.status(200).json({
      success: true,
      message: producerId ? 'Produit rattaché au producteur.' : 'Produit détaché de son producteur.',
      data: link,
    });
  } catch (error) {
    handleError(res, error);
  }
};

/** GET /api/producers/admin/all — brouillons inclus. */
export const getAdminProducers = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const producers = await listAllProducers();
    res.status(200).json({ success: true, data: producers, count: producers.length });
  } catch (error) {
    handleError(res, error);
  }
};

export const getAdminProducer = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const producer = await getProducerById(getRouteParam(req, 'id'));
    if (!producer) {
      res.status(404).json({ success: false, message: 'Producteur introuvable.' });
      return;
    }
    res.status(200).json({ success: true, data: producer });
  } catch (error) {
    handleError(res, error);
  }
};

export const postProducer = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const producer = await createProducer(req.body || {});
    res.status(201).json({ success: true, message: 'Producteur créé.', data: producer });
  } catch (error) {
    handleError(res, error);
  }
};

export const putProducer = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const producer = await updateProducer(getRouteParam(req, 'id'), req.body || {});
    res.status(200).json({ success: true, message: 'Producteur enregistré.', data: producer });
  } catch (error) {
    handleError(res, error);
  }
};

export const removeProducer = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = await deleteProducer(getRouteParam(req, 'id'));
    res.status(200).json({ success: true, message: 'Producteur supprimé.', id });
  } catch (error) {
    handleError(res, error);
  }
};
