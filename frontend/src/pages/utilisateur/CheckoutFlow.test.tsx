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
    const bodies: Array<{ items: unknown; shippingAddress: unknown; idempotencyKey: string; expectedTotalMillimes: number }> = [];
    const requests: string[] = [];
    let cart = [item];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/api/csrf-token') return json({ csrfToken: 'token' });
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart' && req.method === 'GET') return json({ unavailableItemsCount: 0, items: cart });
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
    expect(bodies[0].expectedTotalMillimes).toBe(19000);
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
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [item] });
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

  it.each([
    ['service indisponible', { message: 'Indisponible' }, 503],
    ['réglages incomplets', { standardShippingCost: null, freeShippingThreshold: 25 }, 200],
  ])('affiche uniquement un sous-total lorsque les frais sont inconnus dans le panier : %s', async (_label, settings, status) => {
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/settings/shipping') return json(settings, status);
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [item] });
      return json({}, 404);
    }));
    renderRoutes('/panier');
    await screen.findByText('Calculée à l’étape suivante');
    expect(screen.getAllByText('Sous-total')).toHaveLength(2);
    expect(screen.queryByText('Total estimé')).toBeNull();
    expect(screen.queryByText('Offerte')).toBeNull();
    expect(screen.queryByText('19.000')).toBeNull();
    expect(screen.getByRole('button', { name: 'Passer à la commande' }).hasAttribute('disabled')).toBe(false);
  });

  it('ne transforme pas un prix manquant en zéro dans le panier', async () => {
    const requests: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [{ product: { ...product, price: null, variations: [] }, quantity: 1 }] });
      return json({}, 404);
    }));
    renderRoutes('/panier');
    expect(await screen.findByText('Prix indisponible')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toMatch(/produit, prix, format ou quantité du panier est indisponible/i);
    expect(screen.getByRole('button', { name: 'Passer à la commande' }).hasAttribute('disabled')).toBe(true);
    expect(screen.queryByText(/0\.000 DT/)).toBeNull();
    expect(requests).not.toContain('POST /api/orders');
  });

  it('bloque la confirmation et le coupon si un prix du panier est inconnu', async () => {
    const actor = userEvent.setup();
    const requests: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [{ product: { ...product, price: null, variations: [] }, quantity: 1 }] });
      return json({}, 404);
    }));
    renderRoutes('/paiement');
    expect((await screen.findByRole('alert')).textContent).toMatch(/produit, prix, format ou quantité du panier est indisponible/i);
    await fillCheckout(actor);
    expect(screen.getAllByText('Indisponible').length).toBeGreaterThan(0);
    expect(screen.queryByText(/0\.000 DT/)).toBeNull();
    await actor.type(screen.getByPlaceholderText('Code Promo'), 'TEST');
    expect(screen.getByRole('button', { name: 'Appliquer' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: /Confirmer la commande/i }).hasAttribute('disabled')).toBe(true);
    expect(requests).not.toContain('POST /api/coupons/validate');
    expect(requests).not.toContain('POST /api/orders');
  });

  it.each([
    ['produit manquant', { unavailableItemsCount: 0, items: [{ product: null, quantity: 1 }] }],
    ['identifiant absent', { unavailableItemsCount: 0, items: [{ product: { ...product, id: null, _id: null }, quantity: 1 }] }],
    ['nom malformé', { unavailableItemsCount: 0, items: [{ product: { ...product, name: {} }, quantity: 1 }] }],
    ['format introuvable', { unavailableItemsCount: 0, items: [{ ...item, variationId: 'absent' }] }],
    ['format non choisi', { unavailableItemsCount: 0, items: [{ product, quantity: 1 }] }],
    ['formats non tabulaires', { unavailableItemsCount: 0, items: [{ ...item, product: { ...product, variations: {} } }] }],
    ['formats absents', { unavailableItemsCount: 0, items: [{ product: { ...product, variations: undefined }, quantity: 1 }] }],
    ['formats nuls', { unavailableItemsCount: 0, items: [{ product: { ...product, variations: null }, quantity: 1 }] }],
    ['format malformé dans la liste', { unavailableItemsCount: 0, items: [{ ...item, product: { ...product, variations: [null, product.variations[0]] } }] }],
    ['quantité absente', { unavailableItemsCount: 0, items: [{ product, variationId: item.variationId }] }],
    ['quantité nulle', { unavailableItemsCount: 0, items: [{ ...item, quantity: 0 }] }],
    ['quantité non entière', { unavailableItemsCount: 0, items: [{ ...item, quantity: 1.5 }] }],
    ['quantité objet', { unavailableItemsCount: 0, items: [{ ...item, quantity: { valeur: 1 } }] }],
    ['ligne en double', { unavailableItemsCount: 0, items: [item, item] }],
    ['sous-total trop élevé', { unavailableItemsCount: 0, items: [{ product: { ...product, price: 999_999_999.999, variations: [] }, quantity: 2 }] }],
    ['prix négatif', { unavailableItemsCount: 0, items: [{ ...item, product: { ...product, variations: [{ ...product.variations[0], price: -1 }] } }] }],
    ['prix non décimal', { unavailableItemsCount: 0, items: [{ ...item, product: { ...product, variations: [{ ...product.variations[0], price: '0x10' }] } }] }],
    ['liste absente', { unavailableItemsCount: 0 }],
    ['liste non tabulaire', { unavailableItemsCount: 0, items: {} }],
    ['compteur absent', { items: [item] }],
    ['compteur invalide', { unavailableItemsCount: -1, items: [item] }],
  ])('ne propose pas de devis pour un panier invalide : %s', async (_label, cartResponse) => {
    const requests: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart') return json(cartResponse);
      return json({}, 404);
    }));
    renderRoutes('/panier');
    expect(await screen.findByRole('alert')).toBeTruthy();
    const proceed = screen.queryByRole('button', { name: 'Passer à la commande' });
    if (proceed) expect(proceed.hasAttribute('disabled')).toBe(true);
    expect(screen.queryByText(/0\.000 DT/)).toBeNull();
    expect(requests).not.toContain('POST /api/orders');
  });

  it.each([
    ['produit absent', { product: null, quantity: 1 }],
    ['produit sans identifiant', { product: { ...product, _id: null, id: null }, quantity: 1 }],
    ['formats non tabulaires', { ...item, product: { ...product, variations: {} } }],
    ['quantité objet', { ...item, quantity: { valeur: 1 } }],
  ])('bloque la confirmation si une ligne du checkout est invalide : %s', async (_label, invalidItem) => {
    const actor = userEvent.setup();
    const requests: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [item, invalidItem] });
      return json({}, 404);
    }));
    renderRoutes('/paiement');
    expect(await screen.findByRole('alert')).toBeTruthy();
    await fillCheckout(actor);
    expect(screen.getAllByText('Indisponible').length).toBeGreaterThan(0);
    const confirm = screen.getByRole('button', { name: /Confirmer la commande/i });
    expect(confirm.hasAttribute('disabled')).toBe(true);
    await actor.click(confirm);
    expect(requests).not.toContain('POST /api/orders');
  });

  it('bloque un total dont le sous-total et les frais dépassent ensemble la limite SQL', async () => {
    const requests: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 999_999_999.999 });
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [{ product: { ...product, price: 999_999_999.998, variations: [] }, quantity: 1 }] });
      return json({}, 404);
    }));
    renderRoutes('/panier');
    expect((await screen.findByRole('alert')).textContent).toMatch(/total dépasse la limite/i);
    expect(screen.getByRole('button', { name: 'Passer à la commande' }).hasAttribute('disabled')).toBe(true);
    expect(requests).not.toContain('POST /api/orders');
  });

  it('distingue un prix explicitement nul et confirme zéro millième', async () => {
    const actor = userEvent.setup();
    const bodies: Array<{ expectedTotalMillimes: number }> = [];
    const freeItem = { product: { ...product, price: 0, variations: [] }, quantity: 1 };
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/csrf-token') return json({ csrfToken: 'token' });
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [freeItem] });
      if (path === '/api/orders' && req.method === 'POST') {
        bodies.push(await req.json());
        return json({ data: { _id: 'free-order', orderNumber: 5, total: 0 } }, 201);
      }
      return json({}, 404);
    }));
    renderRoutes('/paiement');
    await fillCheckout(actor);
    expect(screen.getAllByText('0.000 DT').length).toBeGreaterThan(0);
    await actor.click(screen.getByRole('button', { name: /Confirmer la commande/i }));
    expect(await screen.findByText('Commande n°5')).toBeTruthy();
    expect(bodies).toHaveLength(1);
    expect(bodies[0].expectedTotalMillimes).toBe(0);
  });

  it('signale les lignes masquées et ne les retire qu’après une action explicite', async () => {
    const actor = userEvent.setup();
    const requests: string[] = [];
    let unavailableItemsCount = 2;
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/api/csrf-token') return json({ csrfToken: 'token' });
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart/items/unavailable' && req.method === 'DELETE') {
        unavailableItemsCount = 0;
        return json({ unavailableItemsCount, items: [item] });
      }
      if (path === '/api/cart') return json({ unavailableItemsCount, items: [item] });
      return json({}, 404);
    }));
    renderRoutes('/panier');
    expect((await screen.findByRole('alert')).textContent).toMatch(/2 articles.*ne sont plus disponibles/i);
    expect(screen.getByRole('button', { name: 'Passer à la commande' }).hasAttribute('disabled')).toBe(true);
    expect(requests).not.toContain('DELETE /api/cart/items/unavailable');
    await actor.click(screen.getByRole('button', { name: 'Retirer les articles indisponibles' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(requests.filter((request) => request === 'DELETE /api/cart/items/unavailable')).toHaveLength(1);
    expect(screen.getByText('Produit test')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Passer à la commande' }).hasAttribute('disabled')).toBe(false);
    expect(requests).not.toContain('POST /api/orders');
  });

  it('ne présente pas un panier dont toutes les lignes sont masquées comme vide', async () => {
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart') return json({ unavailableItemsCount: 1, items: [] });
      return json({}, 404);
    }));
    renderRoutes('/panier');
    expect((await screen.findByRole('alert')).textContent).toMatch(/1 article.*n’est plus disponible/i);
    expect(screen.queryByText('Panier vide.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Passer à la commande' }).hasAttribute('disabled')).toBe(true);
  });

  it('refuse le checkout direct tant que des lignes masquées subsistent', async () => {
    const requests: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      requests.push(`${req.method} ${path}`);
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart') return json({ unavailableItemsCount: 1, items: [item] });
      return json({}, 404);
    }));
    renderRoutes('/paiement');
    expect((await screen.findByRole('alert')).textContent).toMatch(/articles indisponibles/i);
    expect(screen.getByRole('link', { name: 'Retour au panier' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Confirmer la commande/i })).toBeNull();
    expect(requests).not.toContain('POST /api/orders');
  });

  it('réutilise la même clé après une réponse serveur incertaine', async () => {
    const actor = userEvent.setup();
    const keys: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/csrf-token') return json({ csrfToken: 'token' });
      if (path === '/api/settings/shipping') return json({ standardShippingCost: 5, freeShippingThreshold: 25 });
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [item] });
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

  it('demande une nouvelle confirmation si le total serveur a changé, sans changer la clé de tentative', async () => {
    const actor = userEvent.setup();
    const bodies: Array<{ idempotencyKey: string; expectedTotalMillimes: number; couponCode?: string }> = [];
    let shipping = 5;
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/csrf-token') return json({ csrfToken: 'token' });
      if (path === '/api/settings/shipping') return json({ standardShippingCost: shipping, freeShippingThreshold: 25 });
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [item] });
      if (path === '/api/coupons/validate') return json({ valid: true, couponCode: 'EXEMPLE', discountAmount: 2, message: 'Code appliqué' });
      if (path === '/api/orders') {
        bodies.push(await req.json());
        if (bodies.length === 1) {
          shipping = 6; // Tarif synthétique pour vérifier l'actualisation, pas un réglage réel.
          return json({ code: 'ORDER_TOTAL_CHANGED', message: 'Le total a changé.' }, 409);
        }
        return json({ data: { _id: 'order-after-review', orderNumber: 4, total: 20 } }, 201);
      }
      return json({}, 404);
    }));
    renderRoutes('/paiement');
    await fillCheckout(actor);
    await actor.type(screen.getByPlaceholderText('Code Promo'), 'EXEMPLE');
    await actor.click(screen.getByRole('button', { name: 'Appliquer' }));
    await waitFor(() => expect(screen.getAllByText(/17\.000 DT/).length).toBeGreaterThan(0));
    await actor.click(screen.getByRole('button', { name: /Confirmer la commande/i }));
    expect(await screen.findByText(/Cette tentative n’a pas créé de commande/)).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText(/20\.000 DT/).length).toBeGreaterThan(0));
    await waitFor(() => expect(screen.getByRole('button', { name: /Confirmer la commande/i }).hasAttribute('disabled')).toBe(false));
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({ expectedTotalMillimes: 17000, couponCode: 'EXEMPLE' });
    await actor.click(screen.getByRole('button', { name: /Confirmer la commande/i }));
    expect(await screen.findByText('Commande n°4')).toBeTruthy();
    expect(bodies).toHaveLength(2);
    expect(bodies[1].expectedTotalMillimes).toBe(20000);
    expect(bodies[1].couponCode).toBeUndefined();
    expect(bodies[1].idempotencyKey).toBe(bodies[0].idempotencyKey);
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
      if (path === '/api/cart' && req.method === 'POST') { sent = await req.json(); return json({ unavailableItemsCount: 0, items: [item] }); }
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [item] });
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
        return tokens.length === 1 ? json({ code: 'CSRF_TOKEN_INVALID' }, 403) : json({ unavailableItemsCount: 0, items: [item] });
      }
      if (path === '/api/cart') return json({ unavailableItemsCount: 0, items: [item] });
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

  it('préserve les millièmes et signale les données partielles dans le compte', async () => {
    const actor = userEvent.setup();
    const order = { _id: 'exemple-commande', orderNumber: 8, total: '12.345', status: null, createdAt: 'date invalide',
      items: [{ name: 'Miel exemple', quantity: '3', price: '1.234' }, { name: {}, quantity: null, price: null }, null],
      shippingAddress: { street: {}, city: 'Tunis', postalCode: null, country: 'Tunisie' } };
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/api/users/profile') return json(user);
      if (path === '/api/orders/myorders') return json({ data: [order] });
      return json({}, 404);
    }));
    renderRoutes('/account');
    await screen.findByText(/Bienvenue, Amina/);
    await actor.click(screen.getAllByRole('button', { name: 'Commandes' })[0]);
    expect(await screen.findByText('Commande n°8')).toBeTruthy();
    expect(screen.getAllByText('12.345 DT')).toHaveLength(2);
    expect(screen.getByText('1.234 DT / unité')).toBeTruthy();
    expect(screen.getByText('3.702 DT')).toBeTruthy();
    expect(screen.getByText('Date indisponible')).toBeTruthy();
    expect(screen.getByText('Statut indisponible')).toBeTruthy();
    expect(screen.getAllByText('Article indisponible')).toHaveLength(2);
  });

  it.each([null, 'constructor', {}])('n’invente ni paiement en attente ni montant si une ancienne commande est incomplète : %p', async (status) => {
    const order = { _id: 'exemple-commande', orderNumber: 8, total: null, status, createdAt: 'date invalide', items: null };
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => new URL(req.url).pathname === '/api/orders/myorders'
      ? json({ data: [order] }) : json({}, 404)));
    renderRoutes('/mes-commandes');
    expect(await screen.findByText('Commande n°8')).toBeTruthy();
    expect(screen.getByText('Date indisponible')).toBeTruthy();
    expect(screen.getByText('Statut indisponible')).toBeTruthy();
    expect(screen.getAllByText('Indisponible')).toHaveLength(3);
    expect(screen.queryByText('En attente')).toBeNull();
  });

  it('affiche une erreur récupérable, pas une liste vide, si une commande n’a pas d’identité', async () => {
    vi.stubGlobal('fetch', vi.fn(async (req: Request) => new URL(req.url).pathname === '/api/orders/myorders'
      ? json({ data: [null] }) : json({}, 404)));
    renderRoutes('/mes-commandes');
    expect((await screen.findByRole('alert')).textContent).toMatch(/Impossible de charger vos commandes/);
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy();
    expect(screen.queryByText('Aucune commande')).toBeNull();
  });
});
