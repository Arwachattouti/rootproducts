import { Request } from 'express';
import { errors } from '../middleware/AsyncHandler';

export const getRouteParam = (req: Request, name: string): string => {
  const value = req.params[name];
  if (typeof value !== 'string') {
    throw errors.badRequest(`Paramètre de route invalide : ${name}`);
  }
  return value;
};
