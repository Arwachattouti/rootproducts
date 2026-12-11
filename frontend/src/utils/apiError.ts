/**
 * Messages d'erreur lisibles pour le back-office.
 *
 * Objectif : plus aucun écran admin ne se contente d'un `console.error`.
 * Chaque appel réseau renvoie un message affichable, en français, qui dit
 * *ce qui a échoué* et *ce que l'admin peut faire* — sans exposer de détail
 * technique (ni URL interne, ni corps de réponse brut).
 */

export type FriendlyError = {
  /** Message court affichable tel quel. */
  message: string;
  /** Détail complémentaire (code HTTP, action conseillée). */
  hint?: string;
  /** Vrai quand l'utilisateur peut réessayer sans changer ses données. */
  retryable: boolean;
};

const HTTP_MESSAGES: Record<number, Omit<FriendlyError, 'retryable'>> = {
  400: { message: 'La demande a été refusée : certaines données sont invalides.' },
  401: { message: 'Votre session a expiré. Reconnectez-vous pour continuer.' },
  403: { message: 'Votre compte n’a pas les droits nécessaires pour cette action.' },
  404: { message: 'Cet élément n’existe plus ou a été supprimé.' },
  409: { message: 'Action impossible : un conflit empêche l’enregistrement.' },
  413: { message: 'Le fichier ou la requête est trop volumineux.' },
  429: { message: 'Trop de requêtes en peu de temps. Patientez quelques instants.' },
  500: { message: 'Le serveur a rencontré une erreur. L’action n’a probablement pas été enregistrée.' },
  502: { message: 'Le serveur est momentanément indisponible.' },
  503: { message: 'Le service est momentanément indisponible.' },
  504: { message: 'Le serveur met trop de temps à répondre.' },
};

export const NO_NETWORK: FriendlyError = {
  message: 'Connexion au serveur impossible.',
  hint: 'Vérifiez votre connexion internet, puis réessayez.',
  retryable: true,
};

const errorFromHttpStatus = (status: number): FriendlyError => {
  const known = HTTP_MESSAGES[status];
  return known ? { ...known, retryable: status >= 500 || status === 429 } : { message: 'La demande n’a pas abouti.', retryable: true };
};

/** Réponse HTTP non-OK → message clair (le corps JSON est lu s'il contient un message). */
export const errorFromResponse = async (response: Response, fallback?: string): Promise<FriendlyError> => {
  let serverMessage = '';
  try {
    const body = await response.clone().json();
    if (typeof body?.message === 'string' && body.message.trim()) serverMessage = body.message.trim();
  } catch {
    // Corps non JSON (HTML d'erreur, réponse vide) : on garde le message générique.
  }

  const known = HTTP_MESSAGES[response.status];
  const retryable = response.status >= 500 || response.status === 429;

  if (known) {
    return {
      ...known,
      message: serverMessage || known.message,
      hint: known.hint,
      retryable,
    };
  }

  return {
    message: serverMessage || fallback || 'La demande n’a pas abouti.',
    hint: `Code HTTP ${response.status}`,
    retryable,
  };
};

/**
 * Erreur RTK Query (`{ status, data: { message } }`) → message affichable.
 * Utilisé par les écrans qui n'ont pas besoin du détail `hint`/`retryable`
 * mais qui ne doivent jamais afficher « undefined » au client.
 */
export const messageFromApiError = (error: unknown, fallback = 'Une erreur est survenue.'): string => {
  const data = (error as { data?: unknown })?.data;
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (data && typeof data === 'object') {
    const message = (data as { message?: unknown; error?: unknown }).message ?? (data as { error?: unknown }).error;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  const status = (error as { status?: unknown })?.status;
  if (typeof status === 'number') return errorFromHttpStatus(status).message;
  return errorFromException(error, fallback).message;
};

/** Exception (réseau, parsing, abort) → message clair. */
export const errorFromException = (error: unknown, fallback?: string): FriendlyError => {
  const name = (error as { name?: string })?.name;
  if (name === 'AbortError') {
    return { message: 'La requête a été interrompue.', retryable: true };
  }
  if (error instanceof TypeError) {
    return NO_NETWORK;
  }
  const message = (error as { message?: string })?.message;
  return {
    message: message && message.length < 160 ? message : fallback || 'Une erreur inattendue est survenue.',
    retryable: true,
  };
};
