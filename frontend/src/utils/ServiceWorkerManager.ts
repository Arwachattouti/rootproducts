/**
 * Service Worker Manager
 * Handles registration, lifecycle, and offline notifications
 */

export class ServiceWorkerManager {
  private registration: ServiceWorkerRegistration | null = null;
  private updateCheckInterval: NodeJS.Timeout | null = null;

  /**
   * Enregistrer le Service Worker
   */
  async register(): Promise<void> {
    // Vérifier le support du navigateur
    if (!('serviceWorker' in navigator)) {
      console.log('[SW Manager] Service Workers not supported');
      return;
    }

    // En développement, un cache de service worker masque les modifications :
    // il ne doit être enregistré qu'en production.
    if (!import.meta.env.PROD) {
      return;
    }

    try {
      this.registration = await navigator.serviceWorker.register(
        '/service-worker.js',
        { scope: '/' }
      );

      console.log('[SW Manager] Registered successfully:', this.registration);

      // Vérifier les mises à jour régulièrement
      this.startCheckingForUpdates();

      // Écouter les mises à jour
      this.registration.addEventListener('updatefound', () => {
        this.handleUpdateFound();
      });

      // Afficher les messages du Service Worker
      navigator.serviceWorker.addEventListener('message', event => {
        this.handleMessage(event.data);
      });

      // Écouter les changements de l'état de la connexion
      window.addEventListener('online', () => this.handleOnline());
      window.addEventListener('offline', () => this.handleOffline());

      // Vérifier l'état initial
      if (!navigator.onLine) {
        this.showOfflineNotification();
      }
    } catch (error) {
      console.error('[SW Manager] Registration failed:', error);
    }
  }

  /**
   * Désenregistrer le Service Worker
   */
  async unregister(): Promise<void> {
    if (this.registration) {
      await this.registration.unregister();
      console.log('[SW Manager] Unregistered');
    }
  }

  /**
   * Vérifier les mises à jour
   */
  async checkForUpdates(): Promise<void> {
    if (this.registration) {
      await this.registration.update();
      console.log('[SW Manager] Checked for updates');
    }
  }

  /**
   * Démarrer la vérification automatique des mises à jour
   */
  private startCheckingForUpdates(): void {
    // Vérifier toutes les heures
    this.updateCheckInterval = setInterval(() => {
      this.checkForUpdates();
    }, 60 * 60 * 1000);
  }

  /**
   * Gérer la trouvaille d'une mise à jour
   */
  private handleUpdateFound(): void {
    const newWorker = this.registration?.installing;

    if (!newWorker) return;

    newWorker.addEventListener('statechange', () => {
      if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
        // Nouvelle version disponible
        this.showUpdateNotification();
      }
    });
  }

  /**
   * Afficher une notification de mise à jour
   */
  private showUpdateNotification(): void {
    const message = 'Une nouvelle version de l\'application est disponible.';
    const action = 'Mettre à jour';

    // Créer un élément de notification
    const notification = document.createElement('div');
    notification.className = 'sw-update-notification';
    notification.innerHTML = `
      <div class="sw-notification-content">
        <p>${message}</p>
        <button class="sw-update-btn">${action}</button>
        <button class="sw-dismiss-btn">×</button>
      </div>
    `;

    // Styles
    notification.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: #667eea;
      color: white;
      padding: 16px;
      border-radius: 8px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      z-index: 9999;
      max-width: 300px;
    `;

    document.body.appendChild(notification);

    // Action: mettre à jour
    notification.querySelector('.sw-update-btn')?.addEventListener('click', () => {
      this.updateServiceWorker();
      notification.remove();
    });

    // Ignorer
    notification.querySelector('.sw-dismiss-btn')?.addEventListener('click', () => {
      notification.remove();
    });
  }

  /**
   * Mettre à jour le Service Worker
   */
  private updateServiceWorker(): void {
    const newWorker = this.registration?.installing;

    if (newWorker) {
      newWorker.postMessage({ type: 'SKIP_WAITING' });

      // Attendre l'activation
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
    }
  }

  /**
   * Gérer un message du Service Worker
   */
  private handleMessage(data: { type?: string; tag?: string }): void {
    if (data.type === 'OFFLINE_READY') {
      console.log('[SW Manager] Offline ready');
      this.showOfflineReadyNotification();
    }

    if (data.type === 'SYNC_COMPLETED') {
      console.log('[SW Manager] Sync completed:', data.tag);
      this.showSyncNotification(data.tag ?? 'sync-orders');
    }
  }

  /**
   * Afficher une notification offline
   */
  private showOfflineNotification(): void {
    this.showAlert(
      'Mode hors ligne',
      'Vous êtes actuellement hors ligne. Les données en cache sont affichées.',
      'info'
    );
  }

  /**
   * Afficher une notification offline ready
   */
  private showOfflineReadyNotification(): void {
    this.showAlert(
      'Prêt pour le mode hors ligne',
      'L\'application est maintenant disponible hors ligne.',
      'success'
    );
  }

  /**
   * Afficher une notification de synchronisation
   */
  private showSyncNotification(tag: string): void {
    const messages: Record<string, string> = {
      'sync-orders': 'Votre commande a été synchronisée',
      'sync-cart': 'Votre panier a été synchronisé',
    };

    this.showAlert(
      'Synchronisation',
      messages[tag] || 'Synchronisation en cours',
      'success'
    );
  }

  /**
   * Gérer l'événement online
   */
  private handleOnline(): void {
    console.log('[SW Manager] Back online');
    this.showAlert(
      'Connexion rétablie',
      'Vous êtes de nouveau en ligne.',
      'success'
    );

    // Déclencher la synchronisation en arrière-plan
    if ('serviceWorker' in navigator && 'SyncManager' in window) {
      navigator.serviceWorker.ready.then((registration) => {
        // `SyncManager` n'est pas encore dans lib.dom : on décrit le strict
        // nécessaire plutôt que de passer par `any`.
        const sync = (registration as ServiceWorkerRegistration & {
          sync?: { register: (tag: string) => Promise<void> };
        }).sync;
        void sync?.register('sync-orders');
        void sync?.register('sync-cart');
      });
    }
  }

  /**
   * Gérer l'événement offline
   */
  private handleOffline(): void {
    console.log('[SW Manager] Gone offline');
    this.showAlert(
      'Mode hors ligne',
      'Vous êtes actuellement hors ligne.',
      'warning'
    );
  }

  /**
   * Afficher une alerte générique
   */
  private showAlert(title: string, message: string, type: 'info' | 'success' | 'warning' | 'error'): void {
    const alert = document.createElement('div');
    alert.className = `sw-alert sw-alert-${type}`;
    alert.innerHTML = `
      <div class="sw-alert-content">
        <strong>${title}</strong>
        <p>${message}</p>
      </div>
      <button class="sw-alert-close">×</button>
    `;

    const colors: Record<string, string> = {
      info: '#3498db',
      success: '#2ecc71',
      warning: '#f39c12',
      error: '#e74c3c',
    };

    alert.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${colors[type]};
      color: white;
      padding: 16px;
      border-radius: 8px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      z-index: 9999;
      max-width: 400px;
      animation: slideIn 0.3s ease-out;
    `;

    document.body.appendChild(alert);

    // Fermer après 5 secondes
    const timeout = setTimeout(() => {
      alert.style.opacity = '0';
      setTimeout(() => alert.remove(), 300);
    }, 5000);

    alert.querySelector('.sw-alert-close')?.addEventListener('click', () => {
      clearTimeout(timeout);
      alert.remove();
    });
  }

  /**
   * Obtenir l'état du Service Worker
   */
  getState(): {
    registered: boolean;
    updateAvailable: boolean;
    online: boolean;
  } {
    return {
      registered: this.registration !== null,
      updateAvailable: this.registration?.waiting !== null,
      online: navigator.onLine,
    };
  }

  /**
   * Nettoyer
   */
  destroy(): void {
    if (this.updateCheckInterval) {
      clearInterval(this.updateCheckInterval);
    }
  }
}

// Singleton instance
let serviceWorkerManager: ServiceWorkerManager | null = null;

/**
 * Obtenir ou créer l'instance du Service Worker Manager
 */
export const getServiceWorkerManager = (): ServiceWorkerManager => {
  if (!serviceWorkerManager) {
    serviceWorkerManager = new ServiceWorkerManager();
  }
  return serviceWorkerManager;
};

/**
 * Initialiser le Service Worker Manager
 */
export const initServiceWorker = async (): Promise<void> => {
  const manager = getServiceWorkerManager();
  await manager.register();
};

export default ServiceWorkerManager;
