import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/AuthMiddleware';
import {
  createBooking,
  createWorkshop,
  deleteWorkshop,
  getPublishedWorkshopBySlug,
  getWorkshopById,
  listAllWorkshops,
  listBookings,
  listPublishedWorkshops,
  updateBookingStatus,
  updateWorkshop,
  WorkshopError,
} from '../services/WorkshopService';
import { getRouteParam } from '../utils/RouteParams';
import { logger } from '../utils/logger';

const handleError = (res: Response, error: any) => {
  if (error instanceof WorkshopError) {
    res.status(error.statusCode).json({ success: false, message: error.message, code: error.code });
    return;
  }
  logger.error('Workshop route failed', { error: error?.message });
  res.status(500).json({ success: false, message: 'Erreur lors du traitement de la demande.' });
};

/** GET /api/workshops — ateliers publiés. */
export const getPublicWorkshops = async (_req: Request, res: Response): Promise<void> => {
  try {
    const workshops = await listPublishedWorkshops();
    res.status(200).json({ success: true, data: workshops, count: workshops.length });
  } catch (error) {
    handleError(res, error);
  }
};

/** GET /api/workshops/:slug — détail public. */
export const getPublicWorkshop = async (req: Request, res: Response): Promise<void> => {
  try {
    const workshop = await getPublishedWorkshopBySlug(getRouteParam(req, 'slug'));
    if (!workshop) {
      res.status(404).json({ success: false, message: 'Atelier introuvable.', code: 'WORKSHOP_NOT_FOUND' });
      return;
    }
    res.status(200).json({ success: true, data: workshop });
  } catch (error) {
    handleError(res, error);
  }
};

/** POST /api/workshops/:slug/bookings — réservation publique (sans paiement). */
export const postBooking = async (req: Request, res: Response): Promise<void> => {
  try {
    const booking = await createBooking(getRouteParam(req, 'slug'), req.body || {});
    res.status(201).json({
      success: true,
      message: 'Demande de réservation enregistrée. ROOT history vous confirmera votre place.',
      data: booking,
    });
  } catch (error) {
    handleError(res, error);
  }
};

// ---------------------------- Administration ----------------------------

export const getAdminWorkshops = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const workshops = await listAllWorkshops();
    res.status(200).json({ success: true, data: workshops, count: workshops.length });
  } catch (error) {
    handleError(res, error);
  }
};

export const getAdminWorkshop = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const workshop = await getWorkshopById(getRouteParam(req, 'id'));
    if (!workshop) {
      res.status(404).json({ success: false, message: 'Atelier introuvable.' });
      return;
    }
    res.status(200).json({ success: true, data: workshop });
  } catch (error) {
    handleError(res, error);
  }
};

export const postWorkshop = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const workshop = await createWorkshop(req.body || {});
    res.status(201).json({ success: true, message: 'Atelier créé.', data: workshop });
  } catch (error) {
    handleError(res, error);
  }
};

export const putWorkshop = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const workshop = await updateWorkshop(getRouteParam(req, 'id'), req.body || {});
    res.status(200).json({ success: true, message: 'Atelier enregistré.', data: workshop });
  } catch (error) {
    handleError(res, error);
  }
};

export const removeWorkshop = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = await deleteWorkshop(getRouteParam(req, 'id'));
    res.status(200).json({ success: true, message: 'Atelier supprimé.', id });
  } catch (error) {
    handleError(res, error);
  }
};

export const getBookings = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const workshopId = typeof req.query.workshopId === 'string' ? req.query.workshopId : undefined;
    const bookings = await listBookings(workshopId);
    res.status(200).json({ success: true, data: bookings, count: bookings.length });
  } catch (error) {
    handleError(res, error);
  }
};

export const patchBookingStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const booking = await updateBookingStatus(getRouteParam(req, 'id'), String(req.body?.status || ''));
    res.status(200).json({ success: true, message: 'Réservation mise à jour.', data: booking });
  } catch (error) {
    handleError(res, error);
  }
};
