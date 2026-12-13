import { Request, Response } from 'express';
import { insertRow, selectOne, updateRows } from '../db/supabaseRest';
import { notificationStatus } from '../services/NotificationStatusService';

// @desc    Get global settings
// @route   GET /api/settings
// @access  Private/Admin
export const getSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    let settings = await selectOne('store_settings', { id: 'default' });
    
    // If no settings exist yet, create default settings
    if (!settings) {
      settings = await insertRow('store_settings', { id: 'default' });
    }
    
    res.json(settings);
  } catch (error: any) {
    res.status(500).json({ message: 'Erreur lors de la récupération des paramètres', error: error.message });
  }
};

// @desc    Public shipping settings (used by checkout to display delivery fees)
// @route   GET /api/settings/shipping
// @access  Public (read-only, non-sensitive fields only)
export const getShippingSettings = async (_req: Request, res: Response): Promise<void> => {
  try {
    const settings = await selectOne(
      'store_settings',
      { id: 'default' },
      'standard_shipping_cost,free_shipping_threshold,express_shipping_cost'
    );
    res.json({
      standardShippingCost: Number(settings?.standardShippingCost ?? 5),
      freeShippingThreshold: Number(settings?.freeShippingThreshold ?? 25),
      expressShippingCost: Number(settings?.expressShippingCost ?? 10),
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Impossible de récupérer les frais de livraison', error: error.message });
  }
};

/**
 * @desc    État réel des canaux e-mail et SMS
 * @route   GET /api/settings/notifications
 * @access  Private/Admin
 *
 * Renvoie uniquement des booléens et les NOMS des variables manquantes. Aucune
 * clé, aucun identifiant, aucune adresse n'est transmise au navigateur.
 */
export const getNotificationStatus = (_req: Request, res: Response): void => {
  res.json(notificationStatus());
};

// @desc    Update global settings
// @route   PUT /api/settings
// @access  Private/Admin
export const updateSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    let settings = await selectOne('store_settings', { id: 'default' });
    
    if (settings) {
      // Update existing settings
      settings = (await updateRows('store_settings', { id: 'default' }, req.body))[0];
      res.json(settings);
    } else {
      // Create new settings if they don't exist
      settings = await insertRow('store_settings', { ...req.body, id: 'default' });
      res.status(201).json(settings);
    }
  } catch (error: any) {
    res.status(500).json({ message: 'Erreur lors de la mise à jour des paramètres', error: error.message });
  }
};
