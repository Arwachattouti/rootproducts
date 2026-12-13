import express from 'express';
import {
  getSettings,
  updateSettings,
  getShippingSettings,
  getNotificationStatus,
} from '../controllers/SettingsController';
import { protect, admin } from '../middleware/AuthMiddleware';

const router = express.Router();

// Public read-only shipping fees for checkout display (C-02)
router.get('/shipping', getShippingSettings);

// P2-8 : état réel des canaux d'envoi (jamais de valeur d'identifiant).
router.get('/notifications', protect, admin, getNotificationStatus);

// Only admins can get and update full settings
router.route('/')
  .get(protect, admin, getSettings)
  .put(protect, admin, updateSettings);

export default router;
