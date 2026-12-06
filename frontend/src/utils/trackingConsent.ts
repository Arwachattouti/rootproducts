export interface TrackingConsent {
  analytics: boolean;
  updatedAt: string;
}

export const TRACKING_CONSENT_KEY = 'root-consent-v1';

export const readTrackingConsent = (): TrackingConsent | null => {
  try {
    const value = localStorage.getItem(TRACKING_CONSENT_KEY);
    if (!value) return null;
    const parsed = JSON.parse(value) as TrackingConsent;
    return typeof parsed.analytics === 'boolean' ? parsed : null;
  } catch {
    return null;
  }
};

export const saveTrackingConsent = (analytics: boolean): TrackingConsent => {
  const consent = { analytics, updatedAt: new Date().toISOString() };
  localStorage.setItem(TRACKING_CONSENT_KEY, JSON.stringify(consent));
  window.dispatchEvent(new CustomEvent('root-consent-changed', { detail: consent }));
  return consent;
};

export const runIfAnalyticsAllowed = <T>(
  consent: TrackingConsent | null,
  action: () => T,
): T | undefined => (consent?.analytics ? action() : undefined);
