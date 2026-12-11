import { insertRow, selectOne, selectRows, updateRows } from '../db/supabaseRest';
import { logger } from '../utils/logger';
import { errors } from '../middleware/AsyncHandler';

/**
 * Newsletter — P1-12 (audit du 6 décembre 2026).
 *
 * Avant : les inscriptions étaient jetées dans `contact_messages` et le
 * formulaire annonçait « désinscription possible à tout moment » alors
 * qu'aucune route ne le permettait. Une promesse non tenue est ici une
 * obligation légale non remplie (droit d'opposition).
 *
 * Le lien de désinscription ne contient **jamais l'adresse e-mail** : il
 * transporte un jeton opaque, généré par la base.
 */

export interface NewsletterSubscriber {
  id: string;
  email: string;
  unsubscribeToken?: string;
  subscribedAt?: string;
  unsubscribedAt?: string | null;
}

const normalizeEmail = (email: unknown): string =>
  typeof email === 'string' ? email.trim().toLowerCase() : '';

export class NewsletterService {
  /**
   * Inscrit une adresse. Réinscrire une adresse désinscrite est possible :
   * c'est la même ligne qui est réactivée (l'historique de désinscription est
   * simplement remis à zéro, la ligne n'est jamais supprimée).
   */
  async subscribe(rawEmail: unknown, source = 'site'): Promise<{
    message: string;
    alreadySubscribed: boolean;
    unsubscribeToken: string | null;
  }> {
    const email = normalizeEmail(rawEmail);
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      throw errors.badRequest('Adresse email invalide.', 'INVALID_EMAIL');
    }

    const existing = await selectOne<NewsletterSubscriber>('newsletter_subscribers', { email });
    if (existing) {
      if (!existing.unsubscribedAt) {
        return {
          message: 'Vous êtes déjà inscrit(e) à la newsletter.',
          alreadySubscribed: true,
          unsubscribeToken: existing.unsubscribeToken ?? null,
        };
      }
      const [reactivated] = await updateRows<NewsletterSubscriber>(
        'newsletter_subscribers',
        { id: existing.id },
        { unsubscribedAt: null, subscribedAt: new Date().toISOString() },
      );
      logger.info('Newsletter resubscribed', { email });
      return {
        message: 'Votre inscription est réactivée. Merci !',
        alreadySubscribed: false,
        unsubscribeToken: reactivated?.unsubscribeToken ?? existing.unsubscribeToken ?? null,
      };
    }

    const created = await insertRow<NewsletterSubscriber>('newsletter_subscribers', {
      email,
      source,
    });
    logger.info('Newsletter subscription', { email });
    return {
      message: 'Inscription enregistrée. Merci !',
      alreadySubscribed: false,
      unsubscribeToken: created?.unsubscribeToken ?? null,
    };
  }

  /**
   * Désinscription par jeton. Idempotente : un lien déjà utilisé ne produit
   * pas d'erreur, il confirme simplement l'état (« déjà désinscrit »).
   */
  async unsubscribe(token: unknown): Promise<{ message: string; email: string | null }> {
    const value = typeof token === 'string' ? token.trim() : '';
    if (!value || value.length < 16) {
      throw errors.badRequest('Lien de désinscription invalide.', 'INVALID_UNSUBSCRIBE_TOKEN');
    }

    const subscriber = await selectOne<NewsletterSubscriber>('newsletter_subscribers', {
      unsubscribeToken: value,
    });
    if (!subscriber) {
      throw errors.notFound(
        'Ce lien de désinscription n’est pas reconnu. Il a peut-être déjà été utilisé.',
        'UNSUBSCRIBE_TOKEN_NOT_FOUND',
      );
    }

    if (subscriber.unsubscribedAt) {
      return {
        message: 'Cette adresse est déjà désinscrite : vous ne recevrez plus d’e-mails.',
        email: subscriber.email,
      };
    }

    await updateRows(
      'newsletter_subscribers',
      { id: subscriber.id },
      { unsubscribedAt: new Date().toISOString() },
    );
    logger.info('Newsletter unsubscribed', { subscriberId: subscriber.id });

    return {
      message: 'C’est fait : votre adresse est désinscrite et vous ne recevrez plus d’e-mails.',
      email: subscriber.email,
    };
  }

  /** Jeton de désinscription d'une adresse (pour l'insérer dans un envoi). */
  async tokenFor(email: unknown): Promise<string | null> {
    const normalized = normalizeEmail(email);
    if (!normalized) return null;
    const row = await selectOne<NewsletterSubscriber>('newsletter_subscribers', {
      email: normalized,
    });
    return row?.unsubscribeToken ?? null;
  }

  /** Abonnés actifs (back-office), sans jamais exposer le jeton. */
  async listActive(limit = 200): Promise<{ email: string; subscribedAt?: string }[]> {
    const rows = await selectRows<NewsletterSubscriber>('newsletter_subscribers', {
      select: 'email,subscribedAt',
      order: 'subscribed_at.desc',
      limit,
    });
    return rows
      .filter((row) => !row.unsubscribedAt)
      .map((row) => ({ email: row.email, subscribedAt: row.subscribedAt }));
  }
}

export const newsletterService = new NewsletterService();
