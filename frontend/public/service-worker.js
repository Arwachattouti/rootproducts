/**
 * Service Worker — disponibilité hors ligne de la vitrine.
 *
 * Règles de sécurité appliquées :
 *  - aucune réponse d'API n'est mise en cache (pages personnelles, panier,
 *    commandes, back-office ne doivent jamais resservir de données périmées
 *    ni survivre à une déconnexion) ;
 *  - les pages HTML utilisent « réseau d'abord », avec repli sur la version
 *    en cache puis sur une page hors ligne minimale ;
 *  - les fichiers statiques (JS, CSS, images, polices) sont servis depuis le
 *    cache quand le réseau est indisponible.
 *
 * Historique : la version précédente mettait en cache `GET /api/*` et les
 * pages contenant des données privées, et son installation échouait car elle
 * précachait des fichiers inexistants (`/styles/main.css`, `/manifest.json`…).
 */

const VERSION = 'v2';
const STATIC_CACHE = `rootproducts-static-${VERSION}`;
const PAGE_CACHE = `rootproducts-pages-${VERSION}`;
const IMAGE_CACHE = `rootproducts-images-${VERSION}`;

/** Seuls ces fichiers, réellement servis par l'application, sont précachés. */
const PRECACHE_URLS = ['/', '/index.html'];

const OFFLINE_HTML = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hors ligne — ROOT history</title>
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
       background:#FAFAF9;color:#0B0F13;font-family:system-ui,-apple-system,sans-serif}
  main{max-width:32rem;padding:2rem;text-align:center}
  h1{font-size:1.5rem;margin:0 0 .75rem}
  p{color:#4b5563;line-height:1.6;margin:0 0 1.5rem}
  a{display:inline-block;background:#0B0F13;color:#fff;text-decoration:none;
    padding:.75rem 1.25rem;border-radius:.65rem;font-weight:600}
</style></head>
<body><main>
  <h1>Vous êtes hors ligne</h1>
  <p>Cette page n’est pas disponible sans connexion. Vos données de commande restent
     enregistrées : reconnectez-vous pour finaliser votre parcours.</p>
  <a href="/" data-retry>Réessayer</a>
</main></body></html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      // Un précache incomplet ne doit jamais bloquer l'installation.
      .catch((error) => console.warn('[Service Worker] Précache partiel :', error))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('rootproducts-') && !name.endsWith(VERSION))
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

const isStaticAsset = (url) =>
  /\.(?:js|mjs|css|woff2?|ttf|otf|eot)$/i.test(url.pathname);

const isImage = (url) =>
  /\.(?:png|jpe?g|webp|avif|gif|svg|ico)$/i.test(url.pathname) ||
  url.pathname.startsWith('/images/');

const networkFirst = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response && response.status === 200 && response.type === 'basic') {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    return cached || null;
  }
};

const cacheFirst = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.status === 200) cache.put(request, response.clone());
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Origine différente (Supabase, polices distantes…) : laissé au réseau.
  if (url.origin !== self.location.origin) return;

  // 1. Aucune donnée d'API en cache : jamais de panier ou de commande périmés.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) return;

  // 2. Images : cache d'abord.
  if (isImage(url)) {
    event.respondWith(
      cacheFirst(request, IMAGE_CACHE).catch(
        () =>
          new Response('', { status: 504, statusText: 'Image indisponible hors ligne' })
      )
    );
    return;
  }

  // 3. Ressources de build (JS/CSS/polices) : cache d'abord.
  if (isStaticAsset(url)) {
    event.respondWith(
      cacheFirst(request, STATIC_CACHE).catch(
        () => new Response('', { status: 504, statusText: 'Ressource indisponible hors ligne' })
      )
    );
    return;
  }

  // 4. Navigation et pages : réseau d'abord, repli sur le cache puis hors ligne.
  if (request.mode === 'navigate' || (request.headers.get('Accept') || '').includes('text/html')) {
    event.respondWith(
      networkFirst(request, PAGE_CACHE).then((response) => {
        if (response) return response;
        return (
          caches.match('/index.html').then(
            (cached) =>
              cached ||
              new Response(OFFLINE_HTML, {
                status: 200,
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
              })
          )
        );
      })
    );
  }
});

// Synchronisation en arrière-plan : signale au client qu'il est de nouveau en ligne.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-orders') {
    event.waitUntil(
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) => client.postMessage({ type: 'SYNC_COMPLETED', tag: event.tag }));
      })
    );
  }
});
