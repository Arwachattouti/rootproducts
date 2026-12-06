import { Request, Response } from 'express';
import { insertRow, selectOne, updateRows } from '../db/supabaseRest';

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
