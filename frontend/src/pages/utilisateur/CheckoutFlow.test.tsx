import { configureStore } from '@reduxjs/toolkit';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiService } from '../../state/apiService';
import Checkout from './Paiement';
import Cart from './Panier';
import OrderSuccess from './OrderSuccess';
import MesCommandes from './MesCommandes';
import CommandeDetail from './CommandeDetail';
import Account from './Account';

const nativeRequest = globalThis.Request;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const product = {
  id: 'product-uuid', _id: 'product-uuid', name: 'Produit test', price: 5.5,
  images: [], countInStock: 10, weight: '400 g',
  variations: [{ _id: 'product-uuid-variation-1', weight: 'Grand', price: 7, countInStock: 10 }],
};
const item = { product, variationId: 'product-uuid-variation-1', quantity: 2 };
const user = { id: 'user-1', _id: 'user-1', firstName: 'Amina', lastName: 'Test', email: 'amina@example.test', phone: '20123456', role: 'customer' };

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal('Request', class extends nativeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' && input.startsWith('/') ? `http://localhost${input}` : input, init);
    }
  });
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); sessionStorage.clear(); });

const renderRoutes = (path: string | { pathname: string; state: unknown }, authenticated = true) => {
  const store = configureStore({
    reducer: {
      user: (state = { user: authenticated ? user : null, isAuthenticated: authenticated, isLoading: false }) => state,
      [apiService.reducerPath]: apiService.reducer,
    },
    middleware: (defaults) => defaults().concat(apiService.middleware),
  });
  return render(<Provider store={store}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/paiement" element={<Checkout />} />
    <Route path="/panier" element={<Cart />} />
    <Route path="/order-success" element={<OrderSuccess />} />
    <Route path="/mes-commandes" element={<MesCommandes />} />
    <Route path="/commande/:id" element={<CommandeDetail />} />
    <Route path="/account" element={<Account />} />
    <Route path="/login" element={<h1>Connexion</h1>} />
  </Routes></MemoryRouter></Provider>);
};

const fillCheckout = async (actor: ReturnType<typeof userEvent.setup>) => {
  await screen.findByRole('heading', { name: 'Vos informations' });
  await actor.click(screen.getByRole('button', { name: /Suivant/i }));
  await actor.type(screen.getByLabelText('Adresse complète'), '12 rue du Marché');
  await actor.type(screen.getByLabelText('Ville / Gouvernorat'), 'Tunis');
  await actor.type(screen.getByLabelText('Code postal'), '1000');
  expect(screen.queryByText(/chèque/i)).toBeNull();
  await actor.click(screen.getByRole('button', { name: /Suivant/i }));
  expect(screen.queryByText(/vérifiez votre colis avant de payer|paiement sécurisé à la porte/i)).toBeNull();
  await actor.click(screen.getByRole('button', { name: /Suivant/i }));
  await screen.findByRole('heading', { name: /Prêt à Confirmer/i });
};

describe('panier et validation de commande', () => {
  it('enregistre les coordonnées et affiche la référence renvoyée, sans requête de vidage séparée', async () => {
    const actor = userEvent.setup();
    const bodies: Array<{ items: unknown; shippingAddress: unknown; idempotencyKey: string }> = [];
    const requests: string[] = [];
    let cart = [item];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/api/csrf-token') return json({ csrfToken: 'token' });
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart' && req.method === 'GET') return json({ items: cart });
      if (path === '/api/orders' && req.method === 'POST') {
        bodies.push(await req.json());
        cart = [];
        return json({ success: true, data: { id: 'order-123', _id: 'order-123', orderNumber: 1, total: 19, shippingCost: 5 } }, 201);
      }
      return json({ message: 'Introuvable' }, 404);
    }));
    renderRoutes('/paiement');
    await fillCheckout(actor);
    expect(screen.getAllByText(/19\.000 DT/).length).toBeGreaterThan(0);
    await actor.click(screen.getByRole('button', { name: /Confirmer la commande/i }));
    expect(await screen.findByRole('heading', { name: 'Commande enregistrée !' })).toBeTruthy();
    expect(screen.queryByText(/24\s*h\s*(?:à|-)\s*48\s*h|vous contactera par téléphone/i)).toBeNull();
    expect(screen.getByText('Commande n°1')).toBeTruthy();
    expect(screen.queryByText(/order-123/)).toBeNull();
    expect(screen.getByText('Total enregistré : 19.000 DT')).toBeTruthy();
    expect(bodies).toHaveLength(1);
    expect(bodies[0].items).toEqual([{ product: 'product-uuid', variationId: 'product-uuid-variation-1', quantity: 2 }]);
    expect(bodies[0].shippingAddress).toEqual({
      street: '12 rue du Marché', city: 'Tunis', postalCode: '1000', country: 'Tunisie',
      firstName: 'Amina', lastName: 'Test', email: 'amina@example.test', phone: '20123456',
    });
    expect(bodies[0].idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(requests).not.toContain('DELETE /api/cart');
  });

  it.each([
    ['service indisponible', { message: 'Indisponible' }, 503],
    ['réglages incomplets', { standardShippingCost: null, freeShippingThreshold: 25 }, 200],
  ])('ne présente pas un total de repli et bloque la confirmation : %s', async (_label, shippingResponse, status) => {
    const actor = userEvent.setup();
    const requests: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/api/settings/shipping') return json(shippingResponse, status);
      if (path === '/api/cart') return json({ items: [item] });
      return json({}, 404);
    }));
    renderRoutes('/paiement');
    expect(await screen.findByRole('alert')).toBeTruthy();
    await fillCheckout(actor);
    expect(screen.queryByText(/19\.000 DT/)).toBeNull();
    expect(screen.getAllByText('Indisponible').length).toBeGreaterThan(0);
    const confirm = screen.getByRole('button', { name: /Confirmer la commande/i });
    expect(confirm.hasAttribute('disabled')).toBe(true);
    await actor.click(confirm);
    expect(requests).not.toContain('POST /api/orders');
  });

  it('réutilise la même clé après une réponse serveur incertaine', async () => {
    const actor = userEvent.setup();
    const keys: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/csrf-token') return json({ csrfToken: 'token' });
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart') return json({ items: [item] });
      if (path === '/api/orders') {
        keys.push((await req.json()).idempotencyKey);
        return keys.length === 1 ? json({ message: 'Erreur temporaire' }, 503) : json({ data: { _id: 'existing-order', orderNumber: 2, total: 19, wasReplayed: true } }, 201);
      }
      return json({}, 404);
    }));
    renderRoutes('/paiement');
    await fillCheckout(actor);
    await actor.click(screen.getByRole('button', { name: /Confirmer la commande/i }));
    await waitFor(() => expect(keys).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole('button', { name: /Confirmer la commande/i }).hasAttribute('disabled')).toBe(false));
    await actor.click(screen.getByRole('button', { name: /Confirmer la commande/i }));
    expect(await screen.findByText('Commande n°2')).toBeTruthy();
    expect(screen.queryByText(/existing-order/)).toBeNull();
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    expect(screen.getByText(/commande précédente a bien été retrouvée/i)).toBeTruthy();
  });

  it('ne demande pas de panier protégé pour un visiteur non connecté', async () => {
    const fetchMock = vi.fn(async (req: Request) => new URL(req.url).pathname === '/api/settings/shipping'
      ? json({ standardShippingCost: 5, freeShippingThreshold: 25 }) : json({}, 404));
    vi.stubGlobal('fetch', fetchMock);
    renderRoutes('/panier', false);
    expect(screen.getByRole('heading', { name: /Connectez-vous pour retrouver votre panier/i })).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls.some(([req]) => new URL((req as Request).url).pathname === '/api/cart')).toBe(false);
  });

  it('change la quantité d’un format sans toucher aux autres formats', async () => {
    const actor = userEvent.setup();
    let sent: unknown;
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/csrf-token') return json({ csrfToken: 'token' });
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart' && req.method === 'POST') { sent = await req.json(); return json({ items: [item] }); }
      if (path === '/api/cart') return json({ items: [item] });
      return json({}, 404);
    }));
    const { container } = renderRoutes('/panier');
    await actor.click(await screen.findByRole('button', { name: 'Augmenter la quantité' }));
    await waitFor(() => expect(sent).toEqual({ productId: 'product-uuid', variationId: 'product-uuid-variation-1', quantity: 3 }));
    expect(screen.getByText('Grand')).toBeTruthy();
    expect(container.textContent).not.toMatch(/TVA incluse|certifié SSL|24\s*\/\s*48\s*h/i);
    expect(screen.getByRole('button', { name: 'Passer à la commande' })).toBeTruthy();
  });

  it('réessaie une fois si un autre onglet vient d’initialiser le cookie CSRF', async () => {
    const actor = userEvent.setup();
    let csrfRequests = 0;
    const tokens: Array<string | null> = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/csrf-token') return json({ csrfToken: `token-${++csrfRequests}` });
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart' && req.method === 'POST') {
        tokens.push(req.headers.get('x-csrf-token'));
        return tokens.length === 1 ? json({ code: 'CSRF_TOKEN_INVALID' }, 403) : json({ items: [item] });
      }
      if (path === '/api/cart') return json({ items: [item] });
      return json({}, 404);
    }));
    renderRoutes('/panier');
    await actor.click(await screen.findByRole('button', { name: 'Augmenter la quantité' }));
    await waitFor(() => expect(tokens).toEqual(['token-1', 'token-2']));
    expect(csrfRequests).toBe(2);
  });

  it('retrouve le numéro d’une ancienne confirmation et garde le lien par UUID', async () => {
    const actor = userEvent.setup();
    const requests: string[] = [];
    const order = { _id: 'old-uuid', id: 'old-uuid', orderNumber: 7, items: [], total: 12, status: 'pending', createdAt: '2026-12-30T10:00:00Z', shippingAddress: { street: '12 rue du Marché', city: 'Tunis', postalCode: '1000', country: 'Tunisie' } };
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(path);
      return path === '/api/orders/old-uuid' ? json({ success: true, data: order }) : json({}, 404);
    }));
    renderRoutes({ pathname: '/order-success', state: { orderId: 'old-uuid' } });
    expect(await screen.findByText('Commande n°7')).toBeTruthy();
    expect(screen.queryByText(/old-uuid/)).toBeNull();
    await actor.click(screen.getByRole('button', { name: /Suivre ma commande/i }));
    expect(await screen.findByText('12 rue du Marché')).toBeTruthy();
    expect(screen.getByText('Commande n°7')).toBeTruthy();
    expect(requests).toContain('/api/orders/old-uuid');
  });

  it('affiche le même numéro dans l’espace client', async () => {
    const actor = userEvent.setup();
    const order = { _id: 'account-uuid', orderNumber: 3, items: [], total: 19, status: 'pending', createdAt: '2026-12-30T10:00:00Z' };
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/users/profile') return json(user);
      if (path === '/api/orders/myorders') return json({ data: [order] });
      return json({}, 404);
    }));
    renderRoutes('/account');
    await screen.findByText(/Bienvenue, Amina/);
    await actor.click(screen.getAllByRole('button', { name: 'Commandes' })[0]);
    expect(await screen.findByText('Commande n°3')).toBeTruthy();
    expect(screen.queryByText(/account-uuid/)).toBeNull();
  });

  it('ouvre l’historique et le détail depuis les réponses enveloppées', async () => {
    const actor = userEvent.setup();
    const order = { _id: 'order-123', id: 'order-123', orderNumber: 1, items: [{ product: 'product-uuid', name: 'Produit test', quantity: 2, price: 7 }], total: 19, shippingCost: 5, discountApplied: 0, status: 'pending', paymentStatus: 'pending', createdAt: '2026-12-30T10:00:00Z', shippingAddress: { street: '12 rue du Marché', city: 'Tunis', postalCode: '1000', country: 'Tunisie' } };
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/orders/myorders') return json({ data: [order], pagination: { total: 1 } });
      if (path === '/api/orders/order-123') return json({ success: true, data: order });
      return json({}, 404);
    }));
    renderRoutes('/mes-commandes');
    expect(await screen.findByText('Commande n°1')).toBeTruthy();
    await actor.click(await screen.findByRole('button', { name: /Détails/i }));
    expect(await screen.findByText('12 rue du Marché')).toBeTruthy();
    expect(screen.getByText('Commande n°1')).toBeTruthy();
    expect(screen.queryByText(/order-123/)).toBeNull();
    expect(screen.getByText('5.000 DT')).toBeTruthy();
    expect(screen.getByText('19.000 DT')).toBeTruthy();
  });
});
