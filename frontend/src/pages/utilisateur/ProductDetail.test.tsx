import { configureStore } from '@reduxjs/toolkit';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { Provider } from 'react-redux';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProductCard from '../../components/ProductCard';
import RouteMetadata from '../../components/RouteMetadata';
import { apiService } from '../../state/apiService';
import type { Product } from '../../types';
import ProductDetail from './ProductDetail';

const product: Product = {
  _id: 'verveine',
  name: 'Verveine séchée naturelle',
  description: 'Une infusion délicate du terroir tunisien.',
  price: 5.2,
  images: ['/images/verveine.jpg'],
  category: 'plantes aromatiques',
  countInStock: 20,
  weight: '50g',
  origin: 'Tunisie',
  benefits: ['Effet apaisant', 'Favorise la digestion'],
  ingredients: ['Feuilles de verveine séchées'],
  variations: [],
  reviews: [],
  rating: 0,
  reviewCount: 0,
};

const jsonResponse = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

const nativeRequest = globalThis.Request;

beforeEach(() => {
  // Le navigateur accepte les URL relatives ; Request de Node exige une URL absolue.
  vi.stubGlobal('Request', class extends nativeRequest {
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

const mockApi = (handler: (request: Request) => Response | Promise<Response>) => {
  const fetchMock = vi.fn((request: Request) => Promise.resolve(handler(request)));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const renderRoutes = (initialPath = '/product/verveine', authenticated = false) => {
  const store = configureStore({
    reducer: {
      user: (state = { user: authenticated ? { _id: 'user-1' } : null, isAuthenticated: authenticated, isLoading: false }) => state,
      [apiService.reducerPath]: apiService.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiService.middleware),
  });
  const view = render(
    <Provider store={store}>
      <HelmetProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <RouteMetadata />
          <Link to="/product/autre">Ouvrir une autre fiche</Link>
          <Routes>
            <Route path="/products" element={<ProductCard product={product} />} />
            <Route path="/product/:id" element={<ProductDetail />} />
            <Route path="/panier" element={<h1>Votre panier</h1>} />
            <Route path="/login" element={<h1>Connexion</h1>} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    </Provider>,
  );
  return { ...view, store };
};

const withProduct = (value: unknown, wrapped = true) => (request: Request) => {
  const path = new URL(request.url).pathname;
  if (path.startsWith('/api/producers/by-product/')) return jsonResponse({ success: true, data: null });
  if (path.startsWith('/api/products/')) return jsonResponse(wrapped ? { success: true, data: value } : value);
  return jsonResponse({ message: 'Not found' }, 404);
};

describe('fiche produit et contrat de l’API', () => {
  it('utilise la route canonique du produit uniquement lorsque le domaine est configuré', async () => {
    vi.stubEnv('VITE_SITE_URL', 'https://boutique-test.maison-tunisie.tn');
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
    mockApi(withProduct(product));
    renderRoutes();
    await screen.findByRole('heading', { name: product.name });
    await waitFor(() => expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://boutique-test.maison-tunisie.tn/product/verveine'));
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow');
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe('https://boutique-test.maison-tunisie.tn/product/verveine');
    const schema = JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent || '{}');
    expect(schema.offers.url).toBe('https://boutique-test.maison-tunisie.tn/product/verveine');
  });

  it('ne publie aucun canonique ou JSON-LD produit dans la simulation', async () => {
    vi.stubEnv('VITE_SITE_URL', 'https://boutique-test.maison-tunisie.tn');
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
    mockApi(withProduct(product));
    renderRoutes();
    await screen.findByRole('heading', { name: product.name });
    await waitFor(() => expect(document.title).toContain(product.name));
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.querySelector('meta[property="og:url"]')).toBeNull();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
    expect(document.querySelector('script[type="application/ld+json"]')).toBeNull();
  });

  it('ouvre la fiche depuis une carte avec la réponse enveloppée de production', async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi(withProduct(product));
    renderRoutes('/products');

    await user.click(screen.getByRole('link', { name: /Verveine séchée naturelle/ }));

    expect(await screen.findByRole('heading', { name: product.name })).toBeTruthy();
    expect(screen.getByText('Une infusion délicate du terroir tunisien.')).toBeTruthy();
    expect(screen.getByText(/5\.200/)).toBeTruthy();
    expect(screen.getByText('Feuilles de verveine séchées')).toBeTruthy();
    expect(screen.getByText('Effet apaisant')).toBeTruthy();
    expect(screen.getByRole('img', { name: product.name }).getAttribute('src')).toBe('/images/verveine.jpg');
    expect(screen.getByRole('button', { name: 'Ajouter au panier' }).hasAttribute('disabled')).toBe(false);
    expect(screen.queryByRole('link', { name: /Produit par/ })).toBeNull();
    expect(fetchMock.mock.calls.some(([request]) => request.url.endsWith('/api/products/verveine'))).toBe(true);
  });

  it('affiche la fiche sur fond blanc et remplit le cadre avec la photo', async () => {
    mockApi(withProduct(product));
    const { container } = renderRoutes();
    const image = await screen.findByRole('img', { name: product.name });
    const frame = image.parentElement!;
    expect(container.querySelector('.min-h-screen')?.classList.contains('bg-white')).toBe(true);
    expect(frame.classList.contains('overflow-hidden')).toBe(true);
    expect(frame.classList.contains('aspect-[4/3]')).toBe(true);
    expect(frame.classList.contains('sm:aspect-square')).toBe(true);
    for (const className of ['absolute', 'inset-0', 'h-full', 'w-full', 'object-cover', 'object-center']) {
      expect(image.classList.contains(className)).toBe(true);
    }
  });

  it('garde le fond blanc et aucun canonique pendant le chargement et en cas d’erreur', async () => {
    vi.stubEnv('VITE_SITE_URL', 'https://boutique-test.maison-tunisie.tn');
    let resolveProduct!: (value: Response) => void;
    const pending = new Promise<Response>((resolve) => { resolveProduct = resolve; });
    mockApi((request) => new URL(request.url).pathname.startsWith('/api/producers/')
      ? jsonResponse({ success: true, data: null })
      : pending);
    renderRoutes();
    expect(screen.getByRole('status').classList.contains('bg-white')).toBe(true);
    await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow'));
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    resolveProduct(jsonResponse({ message: 'Indisponible' }, 503));
    await screen.findByRole('heading', { name: 'Fiche produit indisponible' });
    expect(screen.getByRole('alert').parentElement?.classList.contains('bg-white')).toBe(true);
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.querySelector('meta[property="og:url"]')).toBeNull();
  });

  it('accepte également une ancienne réponse contenant directement le produit', async () => {
    mockApi(withProduct(product, false));
    renderRoutes();
    expect(await screen.findByRole('heading', { name: product.name })).toBeTruthy();
  });

  it('affiche une fiche sans planter lorsque des champs facultatifs sont absents', async () => {
    mockApi(withProduct({ ...product, images: null, benefits: null, ingredients: null, reviews: null, price: null }));
    renderRoutes();

    expect(await screen.findByRole('heading', { name: product.name })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Image du produit indisponible' })).toBeTruthy();
    expect(screen.getAllByText('Prix à confirmer').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Prix à confirmer' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Aucun avis pour le moment. Soyez le premier !')).toBeTruthy();
  });

  it('ne transforme pas un stock inconnu en rupture ni en disponibilité garantie', async () => {
    vi.stubEnv('VITE_SITE_URL', 'https://boutique-test.maison-tunisie.tn');
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
    mockApi(withProduct({ ...product, countInStock: null }));
    renderRoutes();
    await screen.findByRole('heading', { name: product.name });
    expect(screen.getByRole('button', { name: 'Disponibilité à confirmer' }).hasAttribute('disabled')).toBe(true);
    expect(screen.queryByText('Épuisé')).toBeNull();
    await waitFor(() => expect(document.querySelector('link[rel="canonical"]')).not.toBeNull());
    const schema = JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent || '{}');
    expect(schema.offers.price).toBe(5.2);
    expect(schema.offers.availability).toBeUndefined();
  });

  it.each([undefined, null, '', 'abc', '0x10', -1, 0.5, 2_147_483_648])(
    'bloque l’achat sans annoncer de rupture pour un stock invalide : %s', async (stock) => {
      mockApi(withProduct({ ...product, countInStock: stock }));
      renderRoutes();
      await screen.findByRole('heading', { name: product.name });
      expect(screen.getByRole('button', { name: 'Disponibilité à confirmer' }).hasAttribute('disabled')).toBe(true);
      expect(screen.queryByText('Épuisé')).toBeNull();
    },
  );

  it.each([
    [0, 'Épuisé', true, 'OutOfStock'],
    [2, 'Ajouter au panier', false, 'InStock'],
    ['2', 'Ajouter au panier', false, 'InStock'],
  ] as const)('distingue le stock réel %s dans la fiche et ses métadonnées', async (stock, label, disabled, availability) => {
    vi.stubEnv('VITE_SITE_URL', 'https://boutique-test.maison-tunisie.tn');
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
    mockApi(withProduct({ ...product, countInStock: stock }));
    renderRoutes();
    await screen.findByRole('heading', { name: product.name });
    expect(screen.getByRole('button', { name: label }).hasAttribute('disabled')).toBe(disabled);
    await waitFor(() => expect(document.querySelector('link[rel="canonical"]')).not.toBeNull());
    const schema = JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent || '{}');
    expect(schema.offers.availability).toBe(`https://schema.org/${availability}`);
  });

  it.each([
    { label: 'absents', value: undefined }, { label: 'null', value: null }, { label: 'entrée null', value: [null] },
    { label: 'identifiant avec espaces', value: [{ _id: ' v ', weight: 'Grand', price: 4, countInStock: 2 }] },
    { label: 'poids malformé', value: [{ _id: 'v', weight: {}, price: 4, countInStock: 2 }] },
    { label: 'identifiant dupliqué', value: [{ _id: 'v', weight: 'A', price: 4, countInStock: 2 }, { _id: 'v', weight: 'B', price: 6, countInStock: 2 }] },
  ])('ne reprend pas le stock produit quand les formats sont malformés : $label', async ({ value }) => {
    mockApi(withProduct({ ...product, countInStock: 20, variations: value }));
    renderRoutes();
    await screen.findByRole('heading', { name: product.name });
    expect(screen.getByRole('button', { name: 'Disponibilité à confirmer' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getAllByText('Prix à confirmer').length).toBeGreaterThan(0);
  });

  it('utilise le prix produit pour un format NULL, comme le panier et la RPC', async () => {
    vi.stubEnv('VITE_SITE_URL', 'https://boutique-test.maison-tunisie.tn');
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
    mockApi(withProduct({ ...product, variations: [{ _id: 'v', weight: 'Grand', price: null, countInStock: 2 }] }));
    renderRoutes();
    await screen.findByRole('heading', { name: product.name });
    expect(screen.getByText(/5\.200/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ajouter au panier' }).hasAttribute('disabled')).toBe(false);
    await waitFor(() => expect(document.querySelector('meta[property="product:price:amount"]')?.getAttribute('content')).toBe('5.2'));
    const schema = JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent || '{}');
    expect(schema.offers.price).toBe(5.2);
  });

  it.each([-1, '0x10', 1.2345])('ne propose pas à l’achat un prix invalide : %s', async (price) => {
    mockApi(withProduct({ ...product, price }));
    renderRoutes();
    await screen.findByRole('heading', { name: product.name });
    expect(screen.getByRole('button', { name: 'Prix à confirmer' }).hasAttribute('disabled')).toBe(true);
  });

  it('affiche un remplacement lorsque la photo ne peut pas être chargée', async () => {
    mockApi(withProduct(product));
    renderRoutes();
    fireEvent.error(await screen.findByRole('img', { name: product.name }));
    expect(screen.getByRole('img', { name: 'Image du produit indisponible' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: product.name })).toBeTruthy();
  });

  it('affiche le producteur uniquement lorsque l’API en renvoie un', async () => {
    mockApi((request) => new URL(request.url).pathname.startsWith('/api/producers/')
      ? jsonResponse({ success: true, data: { slug: 'ferme-olive', name: 'Ferme des Oliviers', locality: 'Sousse' } })
      : jsonResponse({ success: true, data: product }));
    renderRoutes();
    const producerLink = await screen.findByRole('link', { name: /Produit par Ferme des Oliviers/ });
    expect(producerLink.getAttribute('href')).toBe('/producteurs/ferme-olive');
    expect(screen.queryByRole('link', { name: /devenir partenaire/i })).toBeNull();
  });

  it('réserve le lien partenaire aux produits explicitement vendus par un partenaire', async () => {
    mockApi((request) => new URL(request.url).pathname.startsWith('/api/producers/')
      ? jsonResponse({ success: true, data: { slug: 'ferme-olive', name: 'Ferme des Oliviers', locality: 'Sousse', isPartnerSeller: true } })
      : jsonResponse({ success: true, data: product }));
    renderRoutes();
    expect((await screen.findByRole('link', { name: /devenir partenaire/i })).getAttribute('href')).toBe('/partenaires');
  });

  it('change le format, son prix et limite la quantité au stock disponible', async () => {
    const user = userEvent.setup();
    mockApi(withProduct({
      ...product,
      variations: [
        { _id: 'grand', weight: '100g', price: 8.5, countInStock: 3 },
        { _id: 'petit', weight: '50g', price: 5.2, countInStock: 1 },
        { _id: 'vide', weight: '25g', price: 3, countInStock: 0 },
      ],
    }));
    renderRoutes();
    await screen.findByRole('heading', { name: product.name });

    const group = screen.getByRole('group', { name: 'Quantité' });
    const increase = within(group).getByRole('button', { name: 'Augmenter la quantité' });
    await user.click(increase);
    await user.click(increase);
    expect(within(group).getByText('3')).toBeTruthy();
    expect(increase.hasAttribute('disabled')).toBe(true);

    await user.click(screen.getByRole('button', { name: '50g' }));
    expect(within(group).getByText('1')).toBeTruthy();
    expect(screen.getByText(/5\.200/)).toBeTruthy();
    expect(increase.hasAttribute('disabled')).toBe(true);

    await user.click(screen.getByRole('button', { name: '25g' }));
    expect(screen.getByRole('button', { name: 'Épuisé' }).hasAttribute('disabled')).toBe(true);
    expect(within(group).getByText('1')).toBeTruthy();
  });

  it('réinitialise la photo, le format et la quantité en changeant de produit', async () => {
    const user = userEvent.setup();
    const first = {
      ...product,
      images: ['/premiere.jpg', '/deuxieme.jpg'],
      variations: [
        { _id: 'first-a', weight: 'Grand', price: 8, countInStock: 4 },
        { _id: 'first-b', weight: 'Petit', price: 5, countInStock: 4 },
      ],
    };
    const second = {
      ...product,
      _id: 'autre', name: 'Dattes tunisiennes', images: ['/dattes.jpg'],
      variations: [{ _id: 'second-a', weight: '1kg', price: 6, countInStock: 5 }],
    };
    mockApi((request) => {
      const path = new URL(request.url).pathname;
      if (path.startsWith('/api/producers/')) return jsonResponse({ success: true, data: null });
      return jsonResponse({ success: true, data: path.endsWith('/autre') ? second : first });
    });
    renderRoutes();
    await screen.findByRole('heading', { name: product.name });
    await user.click(screen.getByRole('button', { name: 'Voir la photo 2' }));
    await user.click(screen.getByRole('button', { name: 'Petit' }));
    await user.click(screen.getByRole('button', { name: 'Augmenter la quantité' }));
    await user.click(screen.getByRole('link', { name: 'Ouvrir une autre fiche' }));

    expect(await screen.findByRole('heading', { name: 'Dattes tunisiennes' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Dattes tunisiennes' }).getAttribute('src')).toBe('/dattes.jpg');
    expect(within(screen.getByRole('group', { name: 'Quantité' })).getByText('1')).toBeTruthy();
    expect(screen.getByText(/6\.000/)).toBeTruthy();
  });

  it('envoie au panier le format et la quantité choisis', async () => {
    const user = userEvent.setup();
    let cartBody: unknown;
    mockApi(async (request) => {
      const path = new URL(request.url).pathname;
      if (path.startsWith('/api/producers/')) return jsonResponse({ success: true, data: null });
      if (path === '/api/csrf-token') return jsonResponse({ csrfToken: 'test-token' });
      if (path === '/api/cart' && request.method === 'POST') {
        cartBody = await request.json();
        return jsonResponse({ unavailableItemsCount: 0, items: [] });
      }
      return jsonResponse({ success: true, data: { ...product, variations: [
        { _id: 'grand', weight: 'Grand', price: 8, countInStock: 4 },
        { _id: 'petit', weight: 'Petit', price: 5, countInStock: 4 },
      ] } });
    });
    renderRoutes('/product/verveine', true);
    await screen.findByRole('heading', { name: product.name });
    await user.click(screen.getByRole('button', { name: 'Petit' }));
    await user.click(screen.getByRole('button', { name: 'Augmenter la quantité' }));
    await user.click(screen.getByRole('button', { name: 'Ajouter au panier' }));

    expect(await screen.findByRole('heading', { name: 'Votre panier' })).toBeTruthy();
    expect(cartBody).toEqual({ productId: 'verveine', variationId: 'petit', quantity: 2, increment: true });
  });

  it('demande une connexion sans appeler le panier pour un visiteur', async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi(withProduct(product));
    renderRoutes();
    await screen.findByRole('heading', { name: product.name });
    await user.click(screen.getByRole('button', { name: 'Ajouter au panier' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeTruthy();
    expect(fetchMock.mock.calls.some(([request]) => new URL(request.url).pathname === '/api/cart')).toBe(false);
  });

  it('redirige vers la connexion si une session a expiré', async () => {
    const user = userEvent.setup();
    mockApi((request) => {
      const path = new URL(request.url).pathname;
      if (path.startsWith('/api/producers/')) return jsonResponse({ success: true, data: null });
      if (path === '/api/csrf-token') return jsonResponse({ csrfToken: 'test-token' });
      if (path === '/api/cart') return jsonResponse({ message: 'Non autorisé' }, 401);
      return jsonResponse({ success: true, data: product });
    });
    renderRoutes('/product/verveine', true);
    await screen.findByRole('heading', { name: product.name });
    await user.click(screen.getByRole('button', { name: 'Ajouter au panier' }));
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeTruthy();
  });

  it('distingue un produit introuvable d’une erreur temporaire et permet de réessayer', async () => {
    const user = userEvent.setup();
    let calls = 0;
    mockApi((request) => {
      const path = new URL(request.url).pathname;
      if (path.startsWith('/api/producers/')) return jsonResponse({ success: true, data: null });
      calls += 1;
      return calls === 1 ? jsonResponse({ message: 'Indisponible' }, 503) : jsonResponse({ success: true, data: product });
    });
    renderRoutes();

    expect(await screen.findByRole('heading', { name: 'Fiche produit indisponible' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('heading', { name: product.name })).toBeTruthy();
    await waitFor(() => expect(calls).toBe(2));
  });

  it('traite une réponse sans produit comme une fiche introuvable', async () => {
    mockApi(withProduct(null));
    renderRoutes();
    expect(await screen.findByRole('heading', { name: 'Produit introuvable' })).toBeTruthy();
  });

  it('propose le retour à la boutique si le produit est introuvable', async () => {
    mockApi((request) => new URL(request.url).pathname.startsWith('/api/producers/')
      ? jsonResponse({ success: true, data: null })
      : jsonResponse({ message: 'Produit non trouvé' }, 404));
    renderRoutes();
    expect(await screen.findByRole('heading', { name: 'Produit introuvable' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Retour à la boutique' }).getAttribute('href')).toBe('/products');
  });
});
