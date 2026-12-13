import { Request, Response } from 'express';

/** Public liveness endpoint. Deliberately reveals no deployment or dependency details. */
export const getHealth = (_req: Request, res: Response): void => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ status: 'ok' });
};
