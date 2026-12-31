import { configureStore } from '@reduxjs/toolkit';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiService } from '../../state/apiService';
import type { Product } from '../../types';
import Products from './Products';

vi.mock('../../components/ProductCard', () => ({ default: ({ product }: { product: Product }) => <article>{product.name}</article> }));
const nativeRequest = globalThis.Request;
const requests: string[] = [];
const products = Array.from({ length: 24 }, (_, index) => {
  const number = String(index + 1).padStart(2, '0');
  return { _id: `demo-produit-${number}`, name: `Miel exemple ${number}`, category: 'miel', price: 5, countInStock: 1, variations: [] };
});
const Navigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  return <><button onClick={() => navigate(-1)}>Retour navigateur</button><button onClick={() => navigate(1)}>Avant navigateur</button><output data-testid="adresse">{location.search}</output></>;
};
let resetStore: (() => void) | undefined;
beforeEach(() => {
  requests.length = 0;
  vi.stubGlobal('Request', class extends nativeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' && input.startsWith('/') ? `http://localhost${input}` : input, init);
    }
  });
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    requests.push(url.searchParams.toString());
    const search = (url.searchParams.get('search') || '').toLowerCase();
    const result = products.filter((product) => product.name.toLowerCase().includes(search));
    const page = Number(url.searchParams.get('page') || 1);
    const limit = Number(url.searchParams.get('limit') || 20);
    const pages = Math.ceil(result.length / limit);
    return new Response(JSON.stringify({
      data: result.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total: result.length, pages, hasNextPage: page < pages, hasPreviousPage: page > 1 },
      maxPrice: result.length ? 5 : null,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }));
});
afterEach(() => { vi.useRealTimers(); cleanup(); resetStore?.(); resetStore = undefined; vi.unstubAllGlobals(); });
const show = () => {
  const store = configureStore({
    reducer: { [apiService.reducerPath]: apiService.reducer },
    middleware: (defaults) => defaults().concat(apiService.middleware),
  });
  resetStore = () => { store.dispatch(apiService.util.resetApiState()); };
  return render(<Provider store={store}><HelmetProvider><MemoryRouter initialEntries={['/products']}><Products /><Navigation /></MemoryRouter></HelmetProvider></Provider>);
};

describe('catalogue : transport RTK Query et historique', () => {
  it('ne perd aucune touche rapide, temporise une seule requête et restaure retour et avance', async () => {
    show();
    const actor = userEvent.setup();
    expect(await screen.findByText('Miel exemple 01')).toBeTruthy();
    await actor.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(await screen.findByText('Miel exemple 24')).toBeTruthy();
    const beforeSearch = requests.length;
    const search = screen.getByLabelText('Rechercher un produit') as HTMLInputElement;
    await actor.type(search, 'Miel exemple 24');
    expect(search.value).toBe('Miel exemple 24');
    await waitFor(() => expect(screen.getByTestId('adresse').textContent).toContain('search=Miel+exemple+24'));
    await waitFor(() => expect(requests.slice(beforeSearch).some((value) => new URLSearchParams(value).get('search') === 'Miel exemple 24')).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(requests.slice(beforeSearch).map((value) => new URLSearchParams(value).get('search')).filter(Boolean)).toEqual(['Miel exemple 24']);
    expect(screen.queryByText('Miel exemple 01')).toBeNull();
    await actor.click(screen.getByRole('button', { name: 'Retour navigateur' }));
    await waitFor(() => expect(search.value).toBe(''));
    expect(await screen.findByText('Miel exemple 01')).toBeTruthy();
    await actor.click(screen.getByRole('button', { name: 'Avant navigateur' }));
    await waitFor(() => expect(search.value).toBe('Miel exemple 24'));
    expect(await screen.findByText('Miel exemple 24')).toBeTruthy();
  });

  it('annule la frappe encore en attente si le navigateur revient avant la temporisation', async () => {
    show();
    const actor = userEvent.setup();
    await screen.findByText('Miel exemple 01');
    await actor.click(screen.getByRole('button', { name: 'Suivant' }));
    await screen.findByText('Miel exemple 24');
    const search = screen.getByLabelText('Rechercher un produit') as HTMLInputElement;
    vi.useFakeTimers();
    fireEvent.change(search, { target: { value: 'xyz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Retour navigateur' }));
    expect(search.value).toBe('');
    await act(async () => { vi.advanceTimersByTime(300); });
    expect(requests.some((value) => new URLSearchParams(value).get('search') === 'xyz')).toBe(false);
    vi.useRealTimers();
    expect(await screen.findByText('Miel exemple 01')).toBeTruthy();
  });
});
