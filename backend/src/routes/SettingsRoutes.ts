import express from 'express';
import { getSettings, updateSettings, getShippingSettings } from '../controllers/SettingsController';
import { protect, admin } from '../middleware/AuthMiddleware';

const router = express.Router();

// Public read-only shipping fees for checkout display (C-02)
router.get('/shipping', getShippingSettings);

// Only admins can get and update full settings
router.route('/')
  .get(protect, admin, getSettings)
  .put(protect, admin, updateSettings);

export default router;
