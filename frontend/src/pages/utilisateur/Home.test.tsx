import { configureStore } from '@reduxjs/toolkit';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiService } from '../../state/apiService';
import Home from './Home';
import About from './About';

vi.mock('../../hooks/useScrollReveal', () => ({
  useScrollReveal: () => ({ ref: () => {}, isVisible: true }),
}));
vi.mock('../../components/MapView', () => ({ default: () => <div>Carte des origines</div> }));

const names = [
  'Harissa traditionnelle à la vapeur',
  'Corète finement moulue (Mloukhia)',
  'Sauce pesto artisanale',
  'Confiture aux agrumes',
  'Couscous complet de blé dur',
  'Café turc aux agrumes',
  'Miel naturel extra',
  'Huile de lentisque',
];
const products = names.map((name, i) => ({
  _id: `produit-${i}`,
  name,
  description: `Description de ${name}`,
  price: i + 1,
  images: [`/images/produit-${i}.jpg`],
  category: 'terroir',
  countInStock: 5,
  origin: 'Tunisie',
  ingredients: [],
  benefits: [],
  rating: 0,
  reviewCount: 0,
}));
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json' },
});
const NativeRequest = globalThis.Request;

beforeEach(() => {
  vi.stubGlobal('Request', class extends NativeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' && input.startsWith('/') ? `http://localhost${input}` : input, init);
    }
  });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const mockApi = (featured: Response = response({ success: true, data: products }), previewRows = products) => {
  const fetchMock = vi.fn((req: Request | string) => {
    const path = new URL(typeof req === 'string' ? req : req.url, 'http://localhost').pathname;
    if (path === '/api/preview-catalog') return Promise.resolve(response({
      data: previewRows.map((product) => ({ ...product, variations: [], isDemo: false })),
      fetchedAt: '2026-12-30T12:00:00.000Z', incomplete: false,
    }));
    if (path === '/api/products/featured') return Promise.resolve(featured.clone());
    if (path === '/api/producers') return Promise.resolve(response({ data: [] }));
    if (path === '/api/products') return Promise.resolve(response({ data: products }));
    return Promise.resolve(response({ message: 'Introuvable' }, 404));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const renderPage = (page: React.ReactElement, path = '/') => {
  const store = configureStore({
    reducer: {
      user: (state = { user: null, isAuthenticated: false, isLoading: false }) => state,
      [apiService.reducerPath]: apiService.reducer,
    },
    middleware: (defaults) => defaults().concat(apiService.middleware),
  });
  return render(<Provider store={store}><HelmetProvider><MemoryRouter initialEntries={[path]}>{page}</MemoryRouter></HelmetProvider></Provider>);
};

describe('accueil et page Notre histoire', () => {
  it('n’émet pas de canonique depuis l’accueil de la simulation', async () => {
    vi.stubEnv('VITE_SITE_URL', 'https://boutique-test.maison-tunisie.tn');
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
    mockApi();
    renderPage(<Home />);
    await screen.findByRole('heading', { name: names[0] });
    await waitFor(() => expect(document.title).toContain('ROOT history'));
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.querySelector('meta[property="og:url"]')).toBeNull();
  });

  it('émet le canonique configuré pour l’accueil hors simulation', async () => {
    vi.stubEnv('VITE_SITE_URL', 'https://boutique-test.maison-tunisie.tn');
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
    mockApi();
    renderPage(<Home />);
    await waitFor(() => expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://boutique-test.maison-tunisie.tn/'));
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe('https://boutique-test.maison-tunisie.tn/');
  });

  it('affiche les huit fiches réelles dans l’ordre reçu de la sélection éditoriale', async () => {
    const fetchMock = mockApi();
    renderPage(<Home />);
    await screen.findByRole('heading', { name: names[0] });
    const section = screen.getByRole('heading', { name: 'Nos produits' }).closest('section')!;
    const productNames = within(section).getAllByRole('heading', { level: 3 });
    expect(productNames.map((heading) => heading.textContent)).toEqual(names);
    expect(productNames.every((heading) => !heading.className.includes('line-clamp-1'))).toBe(true);
    expect(within(section).getByRole('link', { name: /Harissa traditionnelle/ }).getAttribute('href')).toBe('/product/produit-0');
    expect(within(section).getByRole('link', { name: /Huile de lentisque/ }).getAttribute('href')).toBe('/product/produit-7');
    expect(fetchMock.mock.calls.some(([req]) => new URL(typeof req === 'string' ? req : req.url, 'http://localhost').pathname === '/api/products/featured')).toBe(true);
  });

  it('ne complète pas la sélection avec des produits non demandés si elle est vide', async () => {
    mockApi(response({ success: true, data: [] }));
    renderPage(<Home />);
    expect(await screen.findByText('Aucun produit phare disponible pour le moment.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: names[0] })).toBeNull();
  });

  it('affiche une erreur plutôt que des produits inventés si l’API échoue', async () => {
    mockApi(response({ message: 'Sélection indisponible' }, 503));
    renderPage(<Home />);
    expect(await screen.findByText('Sélection indisponible')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: names[0] })).toBeNull();
  });

  it('conserve les catégories sans charger de photos externes dans la simulation isolée', async () => {
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
    mockApi(response({ success: true, data: [] }), []);
    renderPage(<Home />);
    await screen.findByText('Aucun produit public ou exemple approuvé pour le moment.');
    const categories = screen.getByRole('heading', { name: 'Nos Catégories' }).closest('section')!;
    expect(within(categories).getByText('Douceurs & confiture')).toBeTruthy();
    expect(categories.querySelector('img')).toBeNull();
  });

  it('garde les valeurs détaillées sur Notre histoire et seulement une invitation sur l’accueil', async () => {
    mockApi();
    const home = renderPage(<Home />);
    await screen.findByRole('heading', { name: names[0] });
    expect(screen.getByRole('link', { name: /Découvrir notre histoire/ }).getAttribute('href')).toBe('/about');
    expect(screen.queryByRole('heading', { name: /Nos valeurs|Valeurs Fondamentales/ })).toBeNull();
    expect(screen.queryByText(/est bien plus qu'une marque/)).toBeNull();
    home.unmount();

    renderPage(<About />, '/about');
    expect(await screen.findByRole('heading', { name: 'Valeurs Fondamentales' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Nos Racines' })).toBeTruthy();
    expect(screen.getByText(/est bien plus qu'une marque/)).toBeTruthy();
    expect(screen.queryByText(/Envie de mieux nous connaître/)).toBeNull();
  });
});
