import { cleanup, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AppRoutes from '../../routes/AppRouter';

vi.mock('./sandbox', () => ({ isIsolatedPreview: () => false }));
vi.mock('../../hooks/usePageTracker', () => ({ usePageTracker: () => undefined }));

afterEach(() => cleanup());

describe('routes de simulation hors aperçu', () => {
  it.each(['/producteur', '/apercu/candidatures'])('ne rend pas les données fictives sur %s', (path) => {
    render(<HelmetProvider><MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter></HelmetProvider>);
    expect(screen.getByRole('heading', { name: 'Cette page est introuvable' })).toBeTruthy();
    expect(screen.queryByText(/simulation admin/i)).toBeNull();
    expect(screen.queryByText(/Bonjour, Producteur fictif/i)).toBeNull();
  });
});
