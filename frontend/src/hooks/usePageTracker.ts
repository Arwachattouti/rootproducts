import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTrackPageMutation, useTrackVisitMutation } from '../state/apiService';
import { useSelector } from 'react-redux';
import { selectUser } from '../state/slices/userSlice';
import { v4 as uuidv4 } from 'uuid';
import { useConsent } from '../context/consentContext';
import { runIfAnalyticsAllowed } from '../utils/trackingConsent';
import { isIsolatedPreview } from '../features/partnerPreview/sandbox';

export const usePageTracker = () => {
  const location = useLocation();
  const [trackPage] = useTrackPageMutation();
  const [trackVisit] = useTrackVisitMutation();
  const authState = useSelector(selectUser);
  const { consent } = useConsent();

  useEffect(() => {
    if (isIsolatedPreview()) return;
    runIfAnalyticsAllowed(consent, () => {
    // 1. Gérer le visitorId pour le tracking anonyme
    let visitorId = localStorage.getItem('visitorId');
    if (!visitorId) {
      visitorId = uuidv4();
      localStorage.setItem('visitorId', visitorId);
    }

    const path = location.pathname + location.search;

    // 2. Tracking Global (Anonyme + Connecté)
    if (visitorId) {
      const data = { 
        visitorId, 
        user: authState.user?._id || undefined, 
        path 
      };
      
      trackVisit(data)
        .unwrap()
        .then(() => {
          if (process.env.NODE_ENV !== 'production') {
            console.log(`[Tracker] Visit recorded: ${path}`);
          }
        })
        .catch(err => console.error('[Tracker] Failed to record visit:', err));
    }

    // 3. Tracking Clients (pour le CRM / Mouvement Clients)
    if (authState.isAuthenticated) {
      trackPage({ path })
        .unwrap()
        .catch(err => {
          if (err?.status !== 401) {
            console.error('[Tracker] Failed to track page:', err);
          }
        });
    }
    });
  }, [location.pathname, location.search, authState.isAuthenticated, authState.user?._id, trackPage, trackVisit, consent]);
};
