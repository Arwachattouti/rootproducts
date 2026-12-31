/**
 * Origine canonique explicitement validée et configurée par environnement.
 * Ne jamais utiliser le Host de la requête ni FRONTEND_URL comme repli SEO.
 */
export const normalizeCanonicalOrigin = (value: unknown): string | null => {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();
    const reserved = ['localhost', 'example.com', 'example.net', 'example.org']
      .some((name) => host === name || host.endsWith(`.${name}`)) ||
      ['.localhost', '.example', '.invalid', '.test'].some((suffix) => host.endsWith(suffix));
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      reserved || host.endsWith('.') || !host.includes('.') || /^\d+(?:\.\d+){3}$/.test(host) || host.includes(':')) return null;
    return url.origin;
  } catch {
    return null;
  }
};

export const getCanonicalOrigin = (): string | null => normalizeCanonicalOrigin(process.env.CANONICAL_SITE_URL);
