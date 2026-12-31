/**
 * Simulation partenaire : aucune candidature, commande, notification ou
 * donnée personnelle ne doit atteindre l'API réelle. La seule lecture réseau
 * autorisée est le catalogue public expurgé, en lecture seule, sans transmettre
 * les cookies de l'aperçu à la boutique. La protection serveur complète ce garde-fou.
 */
export const isIsolatedPreview = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return import.meta.env.VITE_ISOLATED_PREVIEW === 'true' ||
    (host.endsWith('.vercel.app') && host !== 'rootproducts.vercel.app');
};

const json = (data: unknown, status = 200): Response => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

/** Installe un faux transport ; même les requêtes inconnues échouent localement. */
export const installPreviewTransport = (): void => {
  if (!isIsolatedPreview()) return;
  const originalFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = input instanceof Request ? input.url : String(input);
    const url = new URL(rawUrl, window.location.origin);
    const method = String(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();

    if (url.origin === window.location.origin && url.pathname.startsWith('/api/')) {
      const path = url.pathname;
      // Endpoint interne strictement limité à une copie du catalogue public.
      // Aucun autre appel réel, paramètre ou écriture n'est autorisé ici.
      if (method === 'GET' && path === '/api/preview-catalog' && !url.search && !url.hash) {
        return originalFetch(input, init);
      }
      if (method === 'GET' && path === '/api/csrf-token') return json({ csrfToken: 'apercu-sans-effet' });
      if (method !== 'GET' && method !== 'HEAD') {
        return json({ success: false, message: 'Action indisponible hors de la simulation partenaire.' }, 403);
      }
      // Aucun prix ou partenaire inventé n'apparaît dans le catalogue de l'aperçu.
      if (path === '/api/products/catalog/search') {
        const requestedPage = Number(url.searchParams.get('page') || 1);
        const requestedLimit = Number(url.searchParams.get('limit') || 20);
        const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
        const limit = Number.isInteger(requestedLimit) && requestedLimit > 0 ? requestedLimit : 20;
        return json({ data: [], pagination: { page, limit, total: 0, pages: 0, hasNextPage: false, hasPreviousPage: page > 1 }, maxPrice: null });
      }
      if (path === '/api/products' || path === '/api/products/featured') return json({ success: true, data: [] });
      if (path === '/api/producers' || path === '/api/workshops') return json({ success: true, data: [] });
      if (path.startsWith('/api/producers/by-product/')) return json({ success: true, data: null });
      if (path === '/api/blogs') return json([]);
      return json({ success: false, message: 'Données non disponibles dans cet aperçu.' }, 404);
    }

    // Aucun appel externe par fetch, ni écriture réseau, ne part de la simulation.
    if (url.origin !== window.location.origin || !['GET', 'HEAD'].includes(method)) {
      return json({ success: false, message: 'Réseau désactivé dans cet aperçu.' }, 403);
    }
    return originalFetch(input, init);
  };
};
