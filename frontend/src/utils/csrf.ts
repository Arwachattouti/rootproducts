/** En-têtes de lecture pour les anciens comptes utilisant un jeton bearer. */
export const readHeaders = (base: Record<string, string> = {}): Record<string, string> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...base };
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
};

/** En-têtes pour les écritures `fetch` hors RTK Query. */
export const writeHeaders = async (base: Record<string, string> = {}): Promise<Record<string, string>> => {
  const headers = readHeaders(base);

  // Le cookie de session est HttpOnly et ne peut pas être détecté via
  // document.cookie. Demander systématiquement le jeton avant une écriture.
  const response = await fetch('/api/csrf-token', { credentials: 'include' });
  if (!response.ok) throw new Error('Impossible de préparer la requête. Réessayez.');
  const data = await response.json();
  if (typeof data?.csrfToken !== 'string' || !data.csrfToken) {
    throw new Error('Impossible de préparer la requête. Réessayez.');
  }
  headers['x-csrf-token'] = data.csrfToken;
  return headers;
};
