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

/** Extrait seulement un message textuel d'une erreur réseau ou RTK Query. */
export const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message) return error.message;
  if (!error || typeof error !== 'object') return fallback;
  const data = 'data' in error ? (error as { data?: unknown }).data : undefined;
  if (data && typeof data === 'object' && 'message' in data) {
    const message = (data as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
};
