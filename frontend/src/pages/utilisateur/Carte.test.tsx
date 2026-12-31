import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../types';
import Carte from './Carte';

const state = vi.hoisted(() => ({ query: {} as Record<string, unknown>, refetch: vi.fn() }));
vi.mock('../../state/apiService', () => ({ useGetProductsQuery: () => ({ ...state.query, refetch: state.refetch }) }));
vi.mock('../../components/MapView', () => ({ default: ({ products, onProductClick }: { products: Product[]; onProductClick: (product: Product) => void }) =>
  products[0] ? <button onClick={() => onProductClick(products[0])}>Ouvrir le marqueur de test</button> : <div>Carte sans marqueur</div>,
}));

beforeEach(() => { state.refetch.mockReset(); state.query = {}; });
afterEach(cleanup);
const page = () => render(<HelmetProvider><MemoryRouter initialEntries={['/carte']}><Routes>
  <Route path="/carte" element={<Carte />} />
  <Route path="/product/:id" element={<h1>Fiche du produit test</h1>} />
</Routes></MemoryRouter></HelmetProvider>);

describe('carte des origines', () => {
  it('indique les limites du catalogue chargé et ne prête pas une origine manquante', async () => {
    state.query = { data: [{ _id: 'id test', name: 'Test', origin: '' }], isLoading: false, isError: false };
    page();
    expect(screen.getByRole('heading', { name: 'Origine non renseignée' })).toBeTruthy();
    expect(screen.getByText(/première page du catalogue/)).toBeTruthy();
    expect(screen.queryByText('Explorer la région')).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Ouvrir le marqueur de test' }));
    expect(await screen.findByRole('heading', { name: 'Fiche du produit test' })).toBeTruthy();
  });

  it('distingue une panne d’une carte vide', async () => {
    state.query = { isLoading: false, isError: true };
    page();
    expect(screen.getByRole('alert').textContent).toContain('Carte momentanément indisponible');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(state.refetch).toHaveBeenCalledOnce();
  });
});
