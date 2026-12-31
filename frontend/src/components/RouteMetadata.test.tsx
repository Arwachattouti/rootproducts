import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeSiteOrigin } from '../config/company';
import { getCanonicalUrl } from '../utils/canonical';
import { setHomeMetaTags, setProductMetaTags } from '../utils/MetaTags';
import RouteMetadata from './RouteMetadata';
import Products from '../pages/utilisateur/Products';
import Blog from '../pages/utilisateur/Blog';
import BlogDetail from '../pages/utilisateur/BlogDetail';
import PortraitProducteur from '../pages/utilisateur/PortraitProducteur';
import AtelierDetail from '../pages/utilisateur/AtelierDetail';

const fixtures = vi.hoisted(() => ({
  article: {
    _id: 'article-test', title: 'Article de test', excerpt: 'Extrait', content: 'Contenu',
    category: 'Culture', author: 'Auteur fictif', date: '2026-12-30', readTime: '2 min',
    image: '/images/article-test.jpg', tags: [],
  },
  producer: { id: 'pr-test', slug: 'portrait-test', name: 'Producteur fictif', specialty: 'Miel', locality: 'Tunis', history: 'Portrait de test', status: 'published', productIds: [] },
  workshop: { id: 'w-test', slug: 'atelier-test', title: 'Atelier fictif', startsAt: '2027-05-01T10:00:00Z', location: 'Tunis', status: 'published', capacity: 10, seatsLeft: 8, seatsTaken: 2, price: 5, durationMinutes: 60 },
  blogResult: {} as Record<string, unknown>,
  blogsResult: {} as Record<string, unknown>,
  producerResult: {} as Record<string, unknown>,
  workshopResult: {} as Record<string, unknown>,
  refetch: vi.fn(),
}));
vi.mock('../state/apiService', () => ({
  useGetProductsQuery: () => ({ data: [], isLoading: false }),
  useGetCatalogPageQuery: () => ({ currentData: { data: [], pagination: { page: 1, limit: 20, total: 0, pages: 0, hasNextPage: false, hasPreviousPage: false }, maxPrice: null }, isLoading: false, isFetching: false, refetch: fixtures.refetch }),
  useGetBlogsQuery: () => fixtures.blogsResult,
  useGetBlogDetailsQuery: () => fixtures.blogResult,
  useGetProducerBySlugQuery: () => fixtures.producerResult,
  useGetWorkshopBySlugQuery: () => fixtures.workshopResult,
  useSendMessageMutation: () => [vi.fn(), { isLoading: false }],
  useBookWorkshopMutation: () => [vi.fn(), { isLoading: false }],
  useUpdateCartMutation: () => [vi.fn(), { isLoading: false }],
}));
vi.mock('./ProductCard', () => ({ default: () => null }));

const origin = 'https://boutique-test.maison-tunisie.tn'; // Adresse de test, jamais appelée.
const page = (path: string) => render(<HelmetProvider><MemoryRouter initialEntries={[path]}>
  <RouteMetadata />
  <Routes>
    <Route path="/products" element={<Products />} />
    <Route path="/blog" element={<Blog />} />
    <Route path="/blog/:id" element={<BlogDetail />} />
    <Route path="/producteurs/:slug" element={<PortraitProducteur />} />
    <Route path="/ateliers/:slug" element={<AtelierDetail />} />
    <Route path="*" element={<div>Page test</div>} />
  </Routes>
</MemoryRouter></HelmetProvider>);
const canonical = () => document.querySelector('link[rel="canonical"]')?.getAttribute('href');
const ogUrl = () => document.querySelector('meta[property="og:url"]')?.getAttribute('content');
const robots = () => document.querySelector('meta[name="robots"]')?.getAttribute('content');

beforeEach(() => {
  vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  fixtures.refetch.mockReset();
  fixtures.blogsResult = { data: [], isLoading: false, isError: false, refetch: fixtures.refetch };
  fixtures.blogResult = { currentData: fixtures.article, isLoading: false, isFetching: false, refetch: fixtures.refetch };
  fixtures.producerResult = { currentData: fixtures.producer, isLoading: false, isFetching: false, isError: false, refetch: fixtures.refetch };
  fixtures.workshopResult = { currentData: fixtures.workshop, isLoading: false, isFetching: false, isError: false, refetch: fixtures.refetch };
});
afterEach(() => {
  cleanup();
  document.querySelectorAll('head [data-rh], #schema-org, link[rel="canonical"], meta[property="og:url"]').forEach((node) => node.remove());
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('domaine canonique explicite', () => {
  it.each(['', 'http://boutique.tn', 'https://root-history.example', 'https://example.com', 'https://local.test', 'https://127.0.0.1', 'https://user:pass@boutique.tn', 'https://boutique.tn/chemin', 'https://boutique.tn/?x=1', 'https://boutique.tn/#x', 'https://boutique.tn.'])(
    'refuse une valeur non valable : %s', (value) => expect(normalizeSiteOrigin(value)).toBe(''),
  );
  it('normalise une origine HTTPS et refuse les chemins ambigus', () => {
    vi.stubEnv('VITE_SITE_URL', 'https://Boutique.Maison-Tunisie.tn:443/');
    expect(getCanonicalUrl('/products')).toBe('https://boutique.maison-tunisie.tn/products');
    expect(getCanonicalUrl('//autre.tn')).toBeUndefined();
    expect(getCanonicalUrl('/products?category=test')).toBeUndefined();
  });
});

describe('métadonnées de pages réelles et de la simulation', () => {
  it.each(['/products', '/blog', '/blog/article-test', '/producteurs/portrait-test', '/ateliers/atelier-test'])('ne déduit pas un domaine lorsque la configuration manque : %s', async (path) => {
    vi.stubEnv('VITE_SITE_URL', '');
    page(path);
    await waitFor(() => expect(robots()).toBe('index, follow'));
    expect(canonical()).toBeUndefined();
    expect(ogUrl()).toBeUndefined();
    expect(document.querySelector('script[type="application/ld+json"]')).toBeNull();
  });

  it.each([
    ['/products', '/products'], ['/blog', '/blog'], ['/blog/article-test', '/blog/article-test'],
    ['/producteurs/portrait-test', '/producteurs/portrait-test'], ['/ateliers/atelier-test', '/ateliers/atelier-test'],
  ])('utilise uniquement l’origine configurée sur %s', async (path, suffix) => {
    vi.stubEnv('VITE_SITE_URL', origin);
    page(path);
    await waitFor(() => expect(canonical()).toBe(`${origin}${suffix}`));
    expect(ogUrl()).toBe(`${origin}${suffix}`);
    expect(robots()).toBe('index, follow');
    if (path.includes('article-test')) {
      const schema = JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent || '{}');
      expect(schema.mainEntityOfPage).toBe(`${origin}/blog/article-test`);
      expect(schema.datePublished).toBe('2026-12-30');
    }
  });

  it.each(['/products', '/blog', '/blog/article-test', '/producteurs/portrait-test', '/ateliers/atelier-test'])('n’émet aucun canonique ni JSON-LD dans l’aperçu, même si un domaine est configuré : %s', async (path) => {
    vi.stubEnv('VITE_SITE_URL', origin);
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
    page(path);
    await waitFor(() => expect(robots()).toBe('noindex, nofollow'));
    expect(canonical()).toBeUndefined();
    expect(ogUrl()).toBeUndefined();
    expect(document.querySelector('script[type="application/ld+json"]')).toBeNull();
  });

  it.each(['/route-inconnue', '/privacy/preferences', '/partenaires', '/producteur'])('n’indexe pas la route privée ou inconnue %s', async (path) => {
    vi.stubEnv('VITE_SITE_URL', origin);
    page(path);
    await waitFor(() => expect(robots()).toBe('noindex, nofollow'));
    expect(canonical()).toBeUndefined();
  });

  it('garde un article en chargement sans indexation ni canonique', async () => {
    vi.stubEnv('VITE_SITE_URL', origin);
    fixtures.blogResult = { isLoading: false, isFetching: true };
    page('/blog/article-test');
    await waitFor(() => expect(robots()).toBe('noindex, nofollow'));
    expect(canonical()).toBeUndefined();
    expect(ogUrl()).toBeUndefined();
  });

  it.each([404, 503])('n’indexe pas un article en erreur %s et distingue la panne', async (status) => {
    vi.stubEnv('VITE_SITE_URL', origin);
    fixtures.blogResult = { error: { status }, isLoading: false, isFetching: false, refetch: fixtures.refetch };
    page('/blog/article-test');
    expect(await screen.findByRole('heading', { name: status === 404 ? 'Article introuvable' : 'Article indisponible' })).toBeTruthy();
    await waitFor(() => expect(robots()).toBe('noindex, nofollow'));
    expect(canonical()).toBeUndefined();
    expect(ogUrl()).toBeUndefined();
    if (status === 503) {
      await userEvent.setup().click(screen.getByRole('button', { name: 'Réessayer' }));
      expect(fixtures.refetch).toHaveBeenCalledTimes(1);
    }
  });

  it('ne transforme pas une panne du blog en liste vide', async () => {
    vi.stubEnv('VITE_SITE_URL', origin);
    fixtures.blogsResult = { isLoading: false, isError: true, refetch: fixtures.refetch };
    page('/blog');
    expect(await screen.findByRole('heading', { name: 'Articles indisponibles' })).toBeTruthy();
    await waitFor(() => expect(robots()).toBe('noindex, nofollow'));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(fixtures.refetch).toHaveBeenCalledTimes(1);
  });

  it('n’invente pas de date d’article absente', async () => {
    vi.stubEnv('VITE_SITE_URL', origin);
    fixtures.blogResult = { currentData: { ...fixtures.article, date: null }, isLoading: false };
    page('/blog/article-test');
    expect(await screen.findByText('Date non renseignée')).toBeTruthy();
    await waitFor(() => expect(canonical()).toBe(`${origin}/blog/article-test`));
    const schema = JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent || '{}');
    expect(schema.datePublished).toBeUndefined();
  });

  it.each([
    ['/producteurs/portrait-test', 'producerResult', fixtures.producer],
    ['/ateliers/atelier-test', 'workshopResult', fixtures.workshop],
  ] as const)('n’indexe pas le brouillon renvoyé par erreur sur %s', async (path, key, item) => {
    vi.stubEnv('VITE_SITE_URL', origin);
    fixtures[key] = { currentData: { ...item, status: 'draft' }, isLoading: false, isError: false };
    page(path);
    await waitFor(() => expect(robots()).toMatch(/^noindex/));
    expect(canonical()).toBeUndefined();
    expect(ogUrl()).toBeUndefined();
  });

  it('ne fabrique ni stock ni note dans l’utilitaire historique', () => {
    vi.stubEnv('VITE_SITE_URL', origin);
    setProductMetaTags({ _id: 'test', name: 'Produit de test', price: 5, variations: [], countInStock: null, reviewCount: 2 });
    const schema = JSON.parse(document.getElementById('schema-org')?.textContent || '{}');
    expect(schema.offers.price).toBe('5');
    expect(schema.offers.availability).toBeUndefined();
    expect(schema.aggregateRating).toBeUndefined();
  });

  it('omet disponibilité et prix des données invalides dans l’utilitaire historique', () => {
    vi.stubEnv('VITE_SITE_URL', origin);
    for (const stock of [-1, 0.5, '0x10', 2_147_483_648]) {
      setProductMetaTags({ _id: 'test', name: 'Produit', price: 5, variations: [], countInStock: stock });
      const schema = JSON.parse(document.getElementById('schema-org')?.textContent || '{}');
      expect(schema.offers.availability).toBeUndefined();
    }
    setProductMetaTags({ _id: 'test', name: 'Produit', price: '0x10', variations: [], countInStock: 2 });
    expect(JSON.parse(document.getElementById('schema-org')?.textContent || '{}').offers).toBeUndefined();
  });

  it('aligne le prix NULL du format sur la RPC et omet les formats ambigus', () => {
    vi.stubEnv('VITE_SITE_URL', origin);
    setProductMetaTags({ _id: 'test', name: 'Produit', price: 5, variations: [{ _id: 'v', price: null, countInStock: 1 }] });
    let schema = JSON.parse(document.getElementById('schema-org')?.textContent || '{}');
    expect(schema.offers.price).toBe('5');
    expect(schema.offers.availability).toBe('https://schema.org/InStock');
    setProductMetaTags({ _id: 'test', name: 'Produit', price: 5, variations: [
      { _id: 'v', price: 2, countInStock: 1 }, { _id: 'v', price: 3, countInStock: 1 },
    ] });
    schema = JSON.parse(document.getElementById('schema-org')?.textContent || '{}');
    expect(schema.offers).toBeUndefined();
    setProductMetaTags({ _id: 'test', name: 'Produit', price: 5 });
    schema = JSON.parse(document.getElementById('schema-org')?.textContent || '{}');
    expect(schema.offers).toBeUndefined();
  });

  it('retire les anciennes métadonnées de l’utilitaire historique en passant à l’aperçu', () => {
    vi.stubEnv('VITE_SITE_URL', origin);
    setProductMetaTags({ _id: 'test', name: 'Produit de test', description: 'Texte', category: 'test', price: 5, images: [] });
    expect(canonical()).toBe(`${origin}/product/test`);
    expect(ogUrl()).toBe(`${origin}/product/test`);
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
    setHomeMetaTags();
    expect(canonical()).toBeUndefined();
    expect(ogUrl()).toBeUndefined();
    expect(document.getElementById('schema-org')).toBeNull();
  });
});
