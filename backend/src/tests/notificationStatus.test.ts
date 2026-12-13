/**
 * P2-8 : l'écran de réglages ne doit pas afficher d'interrupteurs qui ne
 * commandent rien.
 *
 * Ces tests couvrent la route et le service qui décrivent l'état réel des
 * canaux d'envoi. Règle absolue vérifiée ici : la réponse ne contient aucune
 * valeur de configuration, seulement des booléens et des noms de variables.
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';

const ENV_KEYS = [
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_PASS',
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'TWILIO_PHONE_NUMBER',
] as const;

const saved: Record<string, string | undefined> = {};

import { notificationStatus } from '../services/NotificationStatusService';
import { getNotificationStatus } from '../controllers/SettingsController';

const run = () =>
  new Promise<{ status: number; body: any }>((resolve) => {
    const res = {
      statusCode: 200,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(body: any) {
        resolve({ status: this.statusCode, body });
      },
    };
    (getNotificationStatus as any)({}, res);
  });

beforeEach(() => {
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe('État des notifications', () => {
  it('sans configuration, dit que rien n’est envoyé', () => {
    const status = notificationStatus();
    expect(status.email.configured).toBe(false);
    expect(status.email.missing).toEqual(['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS']);
    expect(status.email.behaviour).toContain('Aucun e-mail n’est envoyé');
    expect(status.sms.configured).toBe(false);
  });

  it('e-mail configuré : le dit, sans exposer la moindre valeur', () => {
    process.env.SMTP_HOST = 'smtp.exemple.tn';
    process.env.SMTP_USER = 'boite@exemple.tn';
    process.env.SMTP_PASS = 'secret-a-ne-jamais-sortir';

    const status = notificationStatus();
    expect(status.email.configured).toBe(true);
    expect(status.email.missing).toEqual([]);

    const serialized = JSON.stringify(status);
    expect(serialized).not.toContain('secret-a-ne-jamais-sortir');
    expect(serialized).not.toContain('smtp.exemple.tn');
    expect(serialized).not.toContain('boite@exemple.tn');
  });

  it('SMS : identifiants présents ne signifient pas envoi réel', () => {
    process.env.TWILIO_ACCOUNT_SID = 'ACxxx';
    process.env.TWILIO_AUTH_TOKEN = 'token';
    process.env.TWILIO_PHONE_NUMBER = '+21600000000';

    const status = notificationStatus();
    // Le service journalise sans envoyer : annoncer « configuré » serait faux.
    expect(status.sms.configured).toBe(false);
    expect(status.sms.behaviour).toContain('journalisés');
    expect(status.sms.missing).toEqual([]);
  });

  it('déclare que les interrupteurs de réglages ne commandent rien', () => {
    expect(notificationStatus().togglesEffective).toBe(false);
  });

  it('la route répond en 200 avec le même contrat', async () => {
    const { status, body } = await run();
    expect(status).toBe(200);
    expect(body).toMatchObject({
      email: { configured: false },
      sms: { configured: false },
      togglesEffective: false,
    });
  });
});
