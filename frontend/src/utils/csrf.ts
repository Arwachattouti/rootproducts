/**
 * En-têtes d'écriture pour les appels `fetch` hors RTK Query.
 *
 * Le backend applique une protection CSRF en double soumission dès qu'un
 * cookie `jwt` est présent : sans jeton, une écriture d'administration est
 * refusée en 403 (`CSRF_TOKEN_MISSING`). RTK Query le fait déjà tout seul
 * (voir `csrfBaseQuery`), ce module couvre les appels `fetch` directs.
 */

const hasSessionCookie = (): boolean =>
  typeof document !== 'undefined' && /(^|;\s*)jwt=/.test(document.cookie);

export const writeHeaders = async (base: Record<string, string> = {}): Promise<Record<string, string>> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...base };
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  if (!hasSessionCookie()) return headers;

  try {
    // La route renvoie un jeton et pose le cookie associé (double soumission).
    const response = await fetch('/api/csrf-token', { credentials: 'include' });
    const data = await response.json();
    if (typeof data?.csrfToken === 'string') headers['x-csrf-token'] = data.csrfToken;
  } catch {
    // Sans jeton, l'API tranchera : mieux vaut une erreur explicite qu'un
    // en-tête inventé.
  }
  return headers;
};
