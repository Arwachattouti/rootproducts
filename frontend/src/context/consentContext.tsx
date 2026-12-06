import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { readTrackingConsent, saveTrackingConsent, type TrackingConsent } from '../utils/trackingConsent';

interface ConsentContextValue {
  consent: TrackingConsent | null;
  choose: (analytics: boolean) => void;
}

const ConsentContext = createContext<ConsentContextValue | undefined>(undefined);

export const ConsentProvider = ({ children }: { children: ReactNode }) => {
  const [consent, setConsent] = useState<TrackingConsent | null>(null);

  useEffect(() => {
    setConsent(readTrackingConsent());
    const update = (event: Event) => setConsent((event as CustomEvent<TrackingConsent>).detail);
    window.addEventListener('root-consent-changed', update);
    return () => window.removeEventListener('root-consent-changed', update);
  }, []);

  const choose = (analytics: boolean) => setConsent(saveTrackingConsent(analytics));

  return <ConsentContext.Provider value={{ consent, choose }}>{children}</ConsentContext.Provider>;
};

export const useConsent = (): ConsentContextValue => {
  const value = useContext(ConsentContext);
  if (!value) throw new Error('useConsent doit être utilisé dans ConsentProvider.');
  return value;
};
