/**
 * Service Worker
 * Handles offline support, caching strategy, and background sync
 */

const CACHE_NAME = 'rootproducts-v1';
const API_CACHE_NAME = 'rootproducts-api-v1';
const IMAGE_CACHE_NAME = 'rootproducts-images-v1';

// Files to cache on install
const urlsToCache = [
  '/',
  '/index.html',
  '/404.html',
  '/manifest.json',
  '/styles/main.css',
  '/logo.png',
  '/favicon.ico',
];

// Install event: cache essential files
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[Service Worker] Caching essential files');
        return cache.addAll(urlsToCache);
      })
      .catch(error => {
        console.error('[Service Worker] Cache installation failed:', error);
      })
  );

  // Skip waiting, activate immediately
  self.skipWaiting();
});

// Activate event: clean up old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (
            cacheName !== CACHE_NAME &&
            cacheName !== API_CACHE_NAME &&
            cacheName !== IMAGE_CACHE_NAME
          ) {
            console.log('[Service Worker] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );

  // Claim all clients
  self.clients.claim();
});

// Fetch event: implement caching strategy
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // API requests: Network First, fallback to cache
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          // Cache successful responses
          if (response.status === 200) {
            const cache = caches.open(API_CACHE_NAME);
            cache.then(c => c.put(request, response.clone()));
          }
          return response;
        })
        .catch(() => {
          // Fallback to cached API responses
          return caches.match(request)
            .then(response => {
              if (response) {
                console.log('[Service Worker] Serving cached API response:', request.url);
                return response;
              }

              // Return offline response
              return new Response(
                JSON.stringify({
                  offline: true,
                  message: 'Vous êtes hors ligne. Les données en cache sont affichées.',
                }),
                {
                  status: 503,
                  statusText: 'Service Unavailable',
                  headers: { 'Content-Type': 'application/json' }
                }
              );
            });
        })
    );
    return;
  }

  // Image requests: Cache First, fallback to network
  if (request.destination === 'image') {
    event.respondWith(
      caches.match(request)
        .then(response => {
          if (response) {
            // Update cache in background
            fetch(request)
              .then(freshResponse => {
                if (freshResponse.status === 200) {
                  caches.open(IMAGE_CACHE_NAME)
                    .then(cache => cache.put(request, freshResponse));
                }
              })
              .catch(() => {
                // Silently fail, cached version is already served
              });
            return response;
          }

          // Not in cache, fetch from network
          return fetch(request)
            .then(response => {
              // Cache successful images
              if (response.status === 200) {
                const cache = caches.open(IMAGE_CACHE_NAME);
                cache.then(c => c.put(request, response.clone()));
              }
              return response;
            })
            .catch(() => {
              // Return placeholder for failed images
              return new Response(
                `<svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
                  <rect width="400" height="400" fill="#f0f0f0"/>
                  <text x="50%" y="50%" text-anchor="middle" dy=".3em" fill="#999" font-size="20">
                    Image non disponible
                  </text>
                </svg>`,
                {
                  headers: { 'Content-Type': 'image/svg+xml' }
                }
              );
            });
        })
    );
    return;
  }

  // HTML pages: Network First, fallback to cache
  if (request.headers.get('Accept').includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          // Cache successful HTML
          if (response.status === 200) {
            const cache = caches.open(CACHE_NAME);
            cache.then(c => c.put(request, response.clone()));
          }
          return response;
        })
        .catch(() => {
          // Fallback to cached HTML
          return caches.match(request)
            .then(response => {
              if (response) {
                console.log('[Service Worker] Serving cached page:', request.url);
                return response;
              }

              // Return offline page
              return caches.match('/404.html')
                .then(offlineResponse => {
                  return offlineResponse ||
                    new Response('<h1>Vous êtes hors ligne</h1>', {
                      headers: { 'Content-Type': 'text/html; charset=utf-8' }
                    });
                });
            });
        })
    );
    return;
  }

  // Default: Network First
  event.respondWith(
    fetch(request)
      .then(response => {
        // Cache successful responses
        if (response.status === 200 && request.method === 'GET') {
          const cache = caches.open(CACHE_NAME);
          cache.then(c => c.put(request, response.clone()));
        }
        return response;
      })
      .catch(() => {
        // Fallback to cached response
        return caches.match(request);
      })
  );
});

// Background Sync: sync offline actions when back online
self.addEventListener('sync', event => {
  console.log('[Service Worker] Sync event:', event.tag);

  if (event.tag === 'sync-orders') {
    event.waitUntil(syncOfflineOrders());
  }

  if (event.tag === 'sync-cart') {
    event.waitUntil(syncOfflineCart());
  }
});

// Sync offline orders
async function syncOfflineOrders() {
  try {
    const db = await openIndexedDB();
    const pendingOrders = await getPendingOrders(db);

    for (const order of pendingOrders) {
      try {
        const response = await fetch('/api/v1/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(order.data),
        });

        if (response.ok) {
          await removePendingOrder(db, order.id);
          console.log('[Service Worker] Synced order:', order.id);
        }
      } catch (error) {
        console.error('[Service Worker] Failed to sync order:', error);
      }
    }
  } catch (error) {
    console.error('[Service Worker] Sync failed:', error);
    throw error; // Retry sync
  }
}

// Sync offline cart
async function syncOfflineCart() {
  try {
    const db = await openIndexedDB();
    const cartItems = await getCartItems(db);

    if (cartItems.length === 0) return;

    const response = await fetch('/api/v1/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: cartItems }),
    });

    if (response.ok) {
      await clearCart(db);
      console.log('[Service Worker] Synced cart');
    }
  } catch (error) {
    console.error('[Service Worker] Cart sync failed:', error);
  }
}

// IndexedDB helpers
function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('rootproducts-db', 1);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = event => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('pending-orders')) {
        db.createObjectStore('pending-orders', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('cart')) {
        db.createObjectStore('cart', { keyPath: 'productId' });
      }
    };
  });
}

function getPendingOrders(db) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('pending-orders', 'readonly');
    const store = transaction.objectStore('pending-orders');
    const request = store.getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function removePendingOrder(db, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('pending-orders', 'readwrite');
    const store = transaction.objectStore('pending-orders');
    const request = store.delete(id);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

function getCartItems(db) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('cart', 'readonly');
    const store = transaction.objectStore('cart');
    const request = store.getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function clearCart(db) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('cart', 'readwrite');
    const store = transaction.objectStore('cart');
    const request = store.clear();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

// Message handling
self.addEventListener('message', event => {
  console.log('[Service Worker] Message received:', event.data);

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

console.log('[Service Worker] Loaded and ready!');
