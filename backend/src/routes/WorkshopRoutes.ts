import express from 'express';
import {
  getAdminWorkshop,
  getAdminWorkshops,
  getBookings,
  getPublicWorkshop,
  getPublicWorkshops,
  patchBookingStatus,
  postBooking,
  postWorkshop,
  putWorkshop,
  removeWorkshop,
} from '../controllers/WorkshopController';
import { protect, admin } from '../middleware/AuthMiddleware';
import { asyncHandler } from '../middleware/AsyncHandler';

const router = express.Router();

/** Administration — avant les routes publiques pour éviter les collisions. */
router.get('/admin/all', protect, admin, asyncHandler(getAdminWorkshops));
router.get('/admin/bookings', protect, admin, asyncHandler(getBookings));
router.patch('/admin/bookings/:id', protect, admin, asyncHandler(patchBookingStatus));
router.get('/admin/:id', protect, admin, asyncHandler(getAdminWorkshop));
router.post('/', protect, admin, asyncHandler(postWorkshop));
router.put('/:id', protect, admin, asyncHandler(putWorkshop));
router.delete('/:id', protect, admin, asyncHandler(removeWorkshop));

/** Public */
router.get('/', asyncHandler(getPublicWorkshops));
router.get('/:slug', asyncHandler(getPublicWorkshop));
router.post('/:slug/bookings', asyncHandler(postBooking));

export default router;
