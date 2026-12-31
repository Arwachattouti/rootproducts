import { Request, Response } from 'express';
import { z } from 'zod';
import { insertRow, selectRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';

const newsletterSchema = z.object({
  email: z.string().trim().email().max(254),
  // Le nouveau formulaire demande un accord de contact, pas un consentement
  // marketing. L'ancien contrat sans ce champ reste accepté sans le présumer.
  consentToContact: z.literal(true).optional(),
  // Honeypot anti-bot (même pattern que le formulaire de contact)
  website: z.string().max(200).optional().or(z.literal('')),
});

/**
 * Demande de contact uniquement, conservée dans contact_messages. Aucun
 * abonnement, envoi ou mécanisme de désinscription n'est créé par cette route.
 */
export const subscribeNewsletter = async (req: Request, res: Response) => {
  const validation = newsletterSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({ success: false, message: 'Adresse email invalide.' });
  }
  const { email, website, consentToContact } = validation.data;
  const confirmation = 'Votre demande est enregistrée ou a déjà été reçue. Aucun abonnement à une newsletter n’est confirmé.';
  if (website) {
    return res.status(202).json({ success: true, message: confirmation });
  }
  const normalizedEmail = email.toLowerCase();
  try {
    const existing = await selectRows('contact_messages', {
      filters: { email: normalizedEmail, subject: 'Newsletter' },
      limit: 1,
    });
    if (existing.length > 0) {
      return res.status(200).json({ success: true, message: confirmation });
    }
    await insertRow('contact_messages', {
      name: 'Newsletter',
      email: normalizedEmail,
      subject: 'Newsletter',
      message: consentToContact
        ? 'Demande d’information sur la newsletter. Accord de contact indiqué dans le formulaire ; aucun abonnement confirmé.'
        : 'Demande d’information sur la newsletter. Accord de contact non renseigné ; aucun abonnement confirmé.',
    });
    logger.info('Newsletter information request recorded');
    return res.status(201).json({ success: true, message: confirmation });
  } catch {
    logger.error('Newsletter information request failed');
    return res.status(500).json({ success: false, message: 'Impossible d’enregistrer votre demande. Réessayez plus tard.' });
  }
};
