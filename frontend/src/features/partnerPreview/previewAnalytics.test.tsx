import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGoogleAnalytics } from '../../hooks/useGoogleAnalytics';
import { usePageTracker } from '../../hooks/usePageTracker';
import { CookieConsentBanner } from '../../components/CookieConsentBanner';

const calls = vi.hoisted(() => ({
  page: vi.fn(() => ({ unwrap: () => Promise.resolve() })),
  visit: vi.fn(() => ({ unwrap: () => Promise.resolve() })),
}));

vi.mock('../../context/consentContext', () => ({
  useConsent: () => ({ consent: { analytics: true, updatedAt: '2026-01-01' }, choose: vi.fn() }),
}));
vi.mock('../../state/apiService', () => ({
  useTrackPageMutation: () => [calls.page],
  useTrackVisitMutation: () => [calls.visit],
}));
vi.mock('react-redux', () => ({
  useSelector: () => ({ user: { _id: 'fictif' }, isAuthenticated: true }),
}));

const TrackingProbe = () => {
  useGoogleAnalytics();
  usePageTracker();
  return <CookieConsentBanner />;
};

beforeEach(() => {
  localStorage.clear();
  calls.page.mockClear();
  calls.visit.mockClear();
  vi.stubEnv('VITE_GA_ID', 'G-EXEMPLE');
});
afterEach(() => {
  cleanup();
  document.querySelectorAll('script[data-root-ga]').forEach((script) => script.remove());
  delete window.gtag;
  delete window.dataLayer;
  localStorage.clear();
  vi.unstubAllEnvs();
});

describe('mesure d’audience de l’aperçu', () => {
  it('ne charge aucun traceur et ne suit aucune page même avec un consentement préexistant', () => {
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
    const { queryByRole } = render(<MemoryRouter initialEntries={['/partenaires?exemple=fictif']}><TrackingProbe /></MemoryRouter>);
    expect(document.querySelector('script[data-root-ga]')).toBeNull();
    expect(calls.page).not.toHaveBeenCalled();
    expect(calls.visit).not.toHaveBeenCalled();
    expect(localStorage.getItem('visitorId')).toBeNull();
    expect(queryByRole('region', { name: 'Préférences de confidentialité' })).toBeNull();
  });

  it('conserve la mesure existante hors aperçu lorsque le consentement est accordé', () => {
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
    render(<MemoryRouter initialEntries={['/partenaires']}><TrackingProbe /></MemoryRouter>);
    expect(document.querySelector('script[data-root-ga="G-EXEMPLE"]')).not.toBeNull();
    expect(calls.page).toHaveBeenCalledTimes(1);
    expect(calls.visit).toHaveBeenCalledTimes(1);
  });
});
