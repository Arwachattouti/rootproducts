import { Request, Response } from 'express';
import { z } from 'zod';
import { newsletterService } from '../services/NewsletterService';
import { logger } from '../utils/logger';

/**
 * Newsletter — P1-12 : inscription ET désinscription réelles.
 * L'ancien stockage dans `contact_messages` est remplacé par
 * `newsletter_subscribers`, qui porte l'état de désinscription.
 */

const newsletterSchema = z.object({
  email: z.string().trim().email().max(254),
  // Honeypot anti-bot (même pattern que le formulaire de contact)
  website: z.string().max(200).optional().or(z.literal('')),
});

export const subscribeNewsletter = async (req: Request, res: Response) => {
  const validation = newsletterSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({ success: false, message: 'Adresse email invalide.' });
  }
  const { email, website } = validation.data;

  // Piège à robots : on répond « ok » sans rien enregistrer.
  if (website) {
    return res.status(202).json({ success: true, message: 'Inscription enregistrée.' });
  }

  try {
    const result = await newsletterService.subscribe(email, 'footer');
    return res.status(result.alreadySubscribed ? 200 : 201).json({
      success: true,
      message: result.message,
      // Le jeton sert à construire le lien de désinscription des envois : il
      // est renvoyé ici uniquement pour que le front puisse le proposer
      // immédiatement. Il ne contient aucune donnée personnelle.
      data: { unsubscribeToken: result.unsubscribeToken },
    });
  } catch (error: any) {
    if (error?.statusCode === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    logger.error('Newsletter subscription failed', { error });
    return res.status(500).json({
      success: false,
      message: 'Impossible d’enregistrer votre inscription. Réessayez plus tard.',
    });
  }
};

/**
 * Désinscription par jeton. Le lien ne contient jamais l'adresse e-mail en
 * clair, seulement un jeton opaque généré par la base.
 */
export const unsubscribeNewsletter = async (req: Request, res: Response) => {
  const token = typeof req.query.token === 'string' ? req.query.token : req.params.token;
  try {
    const result = await newsletterService.unsubscribe(token);
    return res.status(200).json({ success: true, message: result.message });
  } catch (error: any) {
    if (error?.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    logger.error('Newsletter unsubscribe failed', { error });
    return res.status(500).json({
      success: false,
      message: 'La désinscription n’a pas pu être enregistrée. Réessayez plus tard.',
    });
  }
};
