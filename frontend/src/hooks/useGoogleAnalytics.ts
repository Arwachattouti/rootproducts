import { useEffect } from 'react';
import { useConsent } from '../context/consentContext';
import { isIsolatedPreview } from '../features/partnerPreview/sandbox';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export const useGoogleAnalytics = () => {
  const { consent } = useConsent();
  const measurementId = import.meta.env.VITE_GA_ID as string | undefined;

  useEffect(() => {
    // Même si un ancien consentement est présent, l'aperçu ne charge aucun traceur.
    if (isIsolatedPreview() || !consent?.analytics || !measurementId || typeof document === 'undefined') return;
    if (document.querySelector(`script[data-root-ga="${measurementId}"]`)) return;

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.dataset.rootGa = measurementId;
    document.head.appendChild(script);
    window.dataLayer = window.dataLayer || [];
    // Conserver la file d'objets arguments utilisée par le snippet officiel gtag.
    // eslint-disable-next-line prefer-rest-params
    window.gtag = function gtag() { window.dataLayer?.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, { anonymize_ip: true });
  }, [consent?.analytics, measurementId]);
};
