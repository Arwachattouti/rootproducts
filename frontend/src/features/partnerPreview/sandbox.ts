/**
 * Démonstration strictement locale : aucune candidature, commande, notification
 * ou donnée personnelle ne doit atteindre l'API réelle dans un aperçu Vercel.
 * La protection serveur complète ce garde-fou ; les données ci-dessous sont
 * volontairement fictives et ne représentent pas des partenaires publiés.
 */
export const isIsolatedPreview = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return import.meta.env.VITE_ISOLATED_PREVIEW === 'true' ||
    (host.endsWith('.vercel.app') && host !== 'rootproducts.vercel.app');
};

const product = {
  id: 'produit-apercu',
  _id: 'produit-apercu',
  name: 'Produit fictif pour l’aperçu',
  description: 'Exemple illustratif : ce produit ne peut pas être commandé.',
  category: 'huile',
  price: 18.5,
  countInStock: 8,
  images: ['/images/produits/huile-lentisque.jpg'],
  variations: [],
  weight: '100 ml',
  origin: 'Commune fictive',
  ingredients: [],
  benefits: [],
  reviews: [],
  rating: 0,
  reviewCount: 0,
  isDemo: true,
};

const sampleProducer = {
  id: 'producteur-apercu',
  slug: 'producteur-fictif-apercu',
  name: 'Producteur fictif (aperçu)',
  locality: 'Commune fictive',
  specialty: 'Savoir-faire fictif',
  history: 'Portrait fictif utilisé uniquement pour vérifier cet aperçu isolé.',
  status: 'published',
  productIds: [product.id],
  isPartnerSeller: true,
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
      if (method === 'GET' && path === '/api/csrf-token') return json({ csrfToken: 'apercu-sans-effet' });
      if (method !== 'GET' && method !== 'HEAD') {
        return json({ success: false, message: 'Action indisponible hors de la simulation partenaire.' }, 403);
      }
      if (path === '/api/products' || path === '/api/products/featured') return json({ success: true, data: [product] });
      if (path === `/api/products/${product.id}`) return json({ success: true, data: product });
      if (path === '/api/producers' || path === '/api/workshops') return json({ success: true, data: [] });
      if (path === `/api/producers/by-product/${product.id}`) return json({ success: true, data: sampleProducer });
      if (path === `/api/producers/${sampleProducer.slug}`) return json({ success: true, data: sampleProducer });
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
