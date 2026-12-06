import { describe, expect, it, vi } from 'vitest';
import { runIfAnalyticsAllowed } from './trackingConsent';

describe('consentement de suivi', () => {
  it('ne lance aucune action de suivi avant un choix explicite', () => {
    const sendTrackingRequest = vi.fn();
    runIfAnalyticsAllowed(null, sendTrackingRequest);
    expect(sendTrackingRequest).not.toHaveBeenCalled();
  });

  it('ne lance aucune action lorsque la mesure est refusée', () => {
    const sendTrackingRequest = vi.fn();
    runIfAnalyticsAllowed({ analytics: false, updatedAt: '2026-11-24T00:00:00.000Z' }, sendTrackingRequest);
    expect(sendTrackingRequest).not.toHaveBeenCalled();
  });

  it('autorise le suivi uniquement après consentement', () => {
    const sendTrackingRequest = vi.fn();
    runIfAnalyticsAllowed({ analytics: true, updatedAt: '2026-11-24T00:00:00.000Z' }, sendTrackingRequest);
    expect(sendTrackingRequest).toHaveBeenCalledTimes(1);
  });
});
