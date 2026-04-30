import express from 'express';
import { getSettings, updateSettings } from '../controllers/SettingsController';
import { protect, admin } from '../middleware/AuthMiddleware';

const router = express.Router();

// Only admins can get and update settings
router.route('/')
  .get(protect, admin, getSettings)
  .put(protect, admin, updateSettings);

export default router;
