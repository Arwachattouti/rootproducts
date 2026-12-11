import { useEffect } from 'react';
import { useConsent } from '../context/consentContext';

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
    if (!consent?.analytics || !measurementId || typeof document === 'undefined') return;
    if (document.querySelector(`script[data-root-ga="${measurementId}"]`)) return;

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.dataset.rootGa = measurementId;
    document.head.appendChild(script);
    window.dataLayer = window.dataLayer || [];
    // `gtag` empile les arguments bruts : signature volontairement variadique.
    window.gtag = (...args: unknown[]) => {
      window.dataLayer?.push(args);
    };
    window.gtag('js', new Date());
    window.gtag('config', measurementId, { anonymize_ip: true });
  }, [consent?.analytics, measurementId]);
};
