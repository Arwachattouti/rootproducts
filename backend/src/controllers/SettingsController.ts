import { Request, Response } from 'express';
import { insertRow, selectOne, updateRows } from '../db/supabaseRest';
import { readMoneyAmount as shippingAmount } from '../utils/money';

const REQUIRED_SHIPPING_FIELDS = ['standardShippingCost', 'freeShippingThreshold'] as const;
const SHIPPING_FIELDS = [...REQUIRED_SHIPPING_FIELDS, 'expressShippingCost'] as const;

// GET /api/settings : lecture admin, jamais de création implicite.
export const getSettings = async (_req: Request, res: Response): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const settings = await selectOne('store_settings', { id: 'default' });
    if (!settings) {
      res.status(404).json({ code: 'SETTINGS_NOT_CONFIGURED', message: 'Paramètres non configurés.' });
      return;
    }
    res.json(settings);
  } catch {
    res.status(503).json({ message: 'Impossible de récupérer les paramètres.' });
  }
};

// GET /api/settings/shipping : aucune valeur inventée si la base est incomplète.
export const getShippingSettings = async (_req: Request, res: Response): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const settings = await selectOne(
      'store_settings',
      { id: 'default' },
      'standard_shipping_cost,free_shipping_threshold,express_shipping_cost'
    );
    const standardShippingCost = shippingAmount(settings?.standardShippingCost);
    const freeShippingThreshold = shippingAmount(settings?.freeShippingThreshold);
    if (standardShippingCost === null || freeShippingThreshold === null) {
      res.status(503).json({ code: 'SHIPPING_SETTINGS_UNAVAILABLE', message: 'Frais de livraison indisponibles.' });
      return;
    }
    res.json({
      standardShippingCost,
      freeShippingThreshold,
      // Un express absent n'empêche pas le standard et ne l'active jamais.
      expressShippingCost: shippingAmount(settings?.expressShippingCost),
    });
  } catch {
    res.status(503).json({ code: 'SHIPPING_SETTINGS_UNAVAILABLE', message: 'Frais de livraison indisponibles.' });
  }
};

// PUT /api/settings : création admin explicite ou mise à jour validée.
export const updateSettings = async (req: Request, res: Response): Promise<void> => {
  res.setHeader('Cache-Control', 'no-store');
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    res.status(400).json({ message: 'Paramètres invalides.' });
    return;
  }
  const changes: Record<string, unknown> = { ...req.body };
  delete changes.id;
  delete changes._id;
  delete changes.updatedAt;
  // Le contrat public utilise les noms camelCase ; éviter qu'un alias SQL
  // écrase après validation une valeur différente dans toDatabaseRow.
  if (['standard_shipping_cost', 'free_shipping_threshold', 'express_shipping_cost'].some((field) => Object.prototype.hasOwnProperty.call(changes, field))) {
    res.status(400).json({ code: 'INVALID_SHIPPING_SETTINGS', message: 'Noms de paramètres de livraison invalides.' });
    return;
  }
  for (const field of SHIPPING_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(changes, field)) {
      const value = shippingAmount(changes[field]);
      if (value === null) {
        res.status(400).json({ code: 'INVALID_SHIPPING_SETTINGS', message: 'Les frais et le seuil doivent être des montants positifs ou nuls, avec au plus trois décimales.' });
        return;
      }
      changes[field] = value;
    }
  }
  try {
    const existing = await selectOne('store_settings', { id: 'default' });
    if (existing) {
      const updated = (await updateRows('store_settings', { id: 'default' }, changes))[0];
      if (!updated) {
        res.status(409).json({ code: 'SETTINGS_CHANGED', message: 'Les paramètres ont changé. Rechargez la page.' });
        return;
      }
      res.json(updated);
      return;
    }
    if (REQUIRED_SHIPPING_FIELDS.some((field) => !Object.prototype.hasOwnProperty.call(changes, field))) {
      res.status(400).json({ code: 'SHIPPING_SETTINGS_REQUIRED', message: 'Renseignez le tarif standard et son seuil de gratuité pour créer les paramètres.' });
      return;
    }
    // Ne pas activer implicitement de choix non confirmés sur une ligne neuve.
    // Ces drapeaux ne prouvent pas à eux seuls que les services y sont reliés.
    // Les champs fournis explicitement par l'admin restent prioritaires.
    // Expliciter NULL évite aussi l'ancien défaut SQL express : l'ancien schéma
    // refuse alors la création tant que la migration n'a pas été appliquée.
    const created = await insertRow('store_settings', {
      emailNotifications: false, orderNotifications: false, stockAlerts: false, newsletterEnabled: false,
      acceptCreditCards: false, acceptPaypal: false, acceptBankTransfer: false,
      ...changes, id: 'default', expressShippingCost: changes.expressShippingCost ?? null,
    });
    res.status(201).json(created);
  } catch {
    res.status(503).json({ message: 'Impossible de sauvegarder les paramètres.' });
  }
};
