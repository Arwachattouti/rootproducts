import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ServiceWorkerManager } from './utils/ServiceWorkerManager';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Le gestionnaire existait mais n'était jamais appelé : aucun mode hors ligne
// n'était donc actif. Il s'enregistre uniquement en production (voir register).
const serviceWorkerManager = new ServiceWorkerManager();
serviceWorkerManager.register().catch(() => {
  /* l'absence de service worker ne doit jamais empêcher l'application de démarrer */
});
