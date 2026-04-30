import { Request, Response } from 'express';
import SettingsModel from '../models/SettingsModel';

// @desc    Get global settings
// @route   GET /api/settings
// @access  Private/Admin
export const getSettings = async (req: Request, res: Response): Promise<void> => {
  try {
    let settings = await SettingsModel.findOne();
    
    // If no settings exist yet, create default settings
    if (!settings) {
      settings = await new SettingsModel({}).save();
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
    let settings = await SettingsModel.findOne();
    
    if (settings) {
      // Update existing settings
      settings = await SettingsModel.findOneAndUpdate({}, req.body, { new: true, runValidators: true });
      res.json(settings);
    } else {
      // Create new settings if they don't exist
      settings = await new SettingsModel(req.body).save();
      res.status(201).json(settings);
    }
  } catch (error: any) {
    res.status(500).json({ message: 'Erreur lors de la mise à jour des paramètres', error: error.message });
  }
};
