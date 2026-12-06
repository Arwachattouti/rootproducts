import { Request, Response } from 'express';
import { z } from 'zod';
import { insertRow, selectRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';

const newsletterSchema = z.object({
  email: z.string().trim().email().max(254),
  // Honeypot anti-bot (même pattern que le formulaire de contact)
  website: z.string().max(200).optional().or(z.literal('')),
});

/**
 * C-08 (audit Phase 1) : inscription newsletter réelle.
 * Stockée dans contact_messages avec un sujet dédié (pas de table dédiée
 * pour l'instant ; une vraie table `newsletter_subscribers` viendra en vague 2).
 */
export const subscribeNewsletter = async (req: Request, res: Response) => {
  const validation = newsletterSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({ success: false, message: 'Adresse email invalide.' });
  }
  const { email, website } = validation.data;
  if (website) {
    return res.status(202).json({ success: true, message: 'Inscription enregistrée.' });
  }
  const normalizedEmail = email.toLowerCase();
  try {
    const existing = await selectRows('contact_messages', {
      filters: { email: normalizedEmail, subject: 'Newsletter' },
      limit: 1,
    });
    if (existing.length > 0) {
      return res.status(200).json({ success: true, message: 'Vous êtes déjà inscrit(e) à la newsletter.' });
    }
    await insertRow('contact_messages', {
      name: 'Newsletter',
      email: normalizedEmail,
      subject: 'Newsletter',
      message: 'Inscription newsletter depuis le pied de page.',
    });
    logger.info('Newsletter subscription', { email: normalizedEmail });
    return res.status(201).json({ success: true, message: 'Inscription enregistrée. Merci !' });
  } catch (error) {
    logger.error('Newsletter subscription failed', { error });
    return res.status(500).json({ success: false, message: 'Impossible de enregistrer votre inscription. Réessayez plus tard.' });
  }
};
