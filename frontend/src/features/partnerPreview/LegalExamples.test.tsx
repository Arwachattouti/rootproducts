import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppRoutes from '../../routes/AppRouter';

const state = vi.hoisted(() => ({ preview: true }));
vi.mock('./sandbox', () => ({ isIsolatedPreview: () => state.preview }));
vi.mock('../../hooks/usePageTracker', () => ({ usePageTracker: () => undefined }));
vi.mock('../../components/Header', () => ({ default: () => <header>En-tête de test</header> }));

const routes = [
  ['/apercu/mentions-legales', 'Mentions légales — exemple'],
  ['/apercu/confidentialite', 'Confidentialité — exemple'],
  ['/apercu/cgv', 'Conditions générales de vente — exemple'],
  ['/apercu/faq', 'Questions fréquentes — exemple'],
  ['/apercu/livraison-retours', 'Livraison et retours — exemple'],
];

const renderPage = (path: string) => render(
  <HelmetProvider><MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter></HelmetProvider>,
);

beforeEach(() => { state.preview = true; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('maquettes légales uniquement dans l’aperçu', () => {
  it.each(routes)('affiche %s avec un avertissement permanent et sans canonique', async (path, heading) => {
    const { container } = renderPage(path);
    expect(await screen.findByRole('heading', { name: heading })).toBeTruthy();
    expect(screen.getByText('Aperçu fictif — ne pas publier')).toBeTruthy();
    expect(screen.getByText(/L’identité, les contacts, le domaine et les textes de politique sont des exemples/i)).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Documents d’exemple' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mentions légales (exemple)' }).getAttribute('href')).toBe('/apercu/mentions-legales');
    expect([...container.querySelectorAll('a[href]')].some((link) => /^(mailto:|tel:)|\.example(?:\/|$)/i.test(link.getAttribute('href') || ''))).toBe(false);
    await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow'));
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.querySelector('meta[property="og:url"]')).toBeNull();
  });

  it('montre des coordonnées et un domaine réservés sans créer de lien de contact', async () => {
    renderPage('/apercu/mentions-legales');
    await screen.findByRole('heading', { name: 'Mentions légales — exemple' });
    expect(screen.getByText('contact@root-history.example')).toBeTruthy();
    expect(screen.getByText('https://boutique.root-history.example')).toBeTruthy();
    expect(screen.getByText(/numéro fictif/i)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'contact@root-history.example' })).toBeNull();
  });

  it('distingue les tarifs confirmés de l’express non disponible et de sa règle non définie', async () => {
    renderPage('/apercu/livraison-retours');
    await screen.findByRole('heading', { name: 'Livraison et retours — exemple' });
    expect(screen.getByText('5,000 DT')).toBeTruthy();
    expect(screen.getByText('25,000 DT')).toBeTruthy();
    expect(screen.getByText('10,000 DT')).toBeTruthy();
    expect(screen.getByText(/L’express n’est pas sélectionnable/)).toBeTruthy();
    expect(screen.getByText(/délais, frais, adresse, exceptions éventuelles et modalités de remboursement restent à définir/i)).toBeTruthy();
  });

  it.each(routes)('ne rend aucun exemple hors aperçu sur %s', async (path) => {
    state.preview = false;
    renderPage(path);
    expect(await screen.findByRole('heading', { name: 'Cette page est introuvable' })).toBeTruthy();
    expect(screen.queryByText('Aperçu fictif — ne pas publier')).toBeNull();
    expect(screen.queryByText('contact@root-history.example')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Mentions légales (exemple)' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'FAQ (exemple)' })).toBeNull();
  });
});
