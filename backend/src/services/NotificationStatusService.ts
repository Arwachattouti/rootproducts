
/**
 * P2-8 : visibilité réelle sur les canaux de notification.
 *
 * Constat de l'audit : l'administration affichait des interrupteurs
 * « Notifications par e-mail », « Notifications de commandes », « Alertes de
 * stock » qui ne commandaient **rien** (`store_settings` n'est lu par aucun
 * service d'envoi). Un réglage inopérant est pire qu'une absence de réglage :
 * l'admin croit avoir désactivé des envois qui partent quand même.
 *
 * Cette route ne prétend pas brancher les notifications : elle expose leur
 * état **réel**, celui des variables d'environnement du serveur. L'interface
 * peut alors écrire « configuré » ou « non configuré » au lieu d'afficher un
 * interrupteur mensonger.
 */
export interface NotificationChannel {
  /** `true` seulement si les identifiants nécessaires sont présents côté serveur. */
  configured: boolean;
  /** Ce qui manque, en clair, sans jamais révéler de valeur. */
  missing: string[];
  /** Précision honnête sur ce qui se passe quand le canal n'est pas configuré. */
  behaviour: string;
}

export interface NotificationStatus {
  email: NotificationChannel;
  sms: NotificationChannel;
  /** Les interrupteurs `store_settings` commandent-ils réellement les envois ? */
  togglesEffective: false;
}

const EMAIL_VARS = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'] as const;
const SMS_VARS = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_PHONE_NUMBER'] as const;

const missingVars = (names: readonly string[]) => names.filter((name) => !process.env[name]);

export const notificationStatus = (): NotificationStatus => {
  const missingEmail = missingVars(EMAIL_VARS);
  const missingSms = missingVars(SMS_VARS);

  return {
    email: {
      configured: missingEmail.length === 0,
      missing: missingEmail,
      behaviour:
        missingEmail.length === 0
          ? 'Les e-mails transactionnels sont remis au serveur SMTP.'
          : 'Aucun e-mail n’est envoyé : les envois sont journalisés puis abandonnés.',
    },
    sms: {
      // Le service SMS journalise sans envoyer, même quand Twilio est configuré :
      // l'audit P2-8 l'a relevé et il reste vrai tant que le SDK n'est pas branché.
      configured: false,
      missing: missingSms,
      behaviour:
        missingSms.length === 0
          ? 'Identifiants Twilio présents, mais aucun envoi réel n’est encore branché : les SMS sont seulement journalisés.'
          : 'Aucun SMS n’est envoyé : les envois sont seulement journalisés.',
    },
    // Valeur constante, et c'est le point : aucun service ne lit ces réglages.
    togglesEffective: false,
  };
};
