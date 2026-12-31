import { configureStore } from '@reduxjs/toolkit';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../types';
import ProductCard from './ProductCard';

const mocks = vi.hoisted(() => ({ updateCart: vi.fn() }));
vi.mock('../state/apiService', () => ({
  useUpdateCartMutation: () => [mocks.updateCart, { isLoading: false, isSuccess: false }],
}));
vi.mock('../state/slices/userSlice', () => ({
  selectUser: (state: { user: unknown }) => state.user,
}));

const product: Product = {
  _id: 'produit-test', name: 'Produit test', description: 'Description fictive', category: 'test',
  price: 5.125, variations: [], countInStock: 2, images: [], origin: 'Tunis',
  ingredients: [], benefits: [], rating: 0, reviewCount: 0,
};

const show = (value: unknown) => {
  const store = configureStore({ reducer: { user: (state = { user: { _id: 'client-test' }, isAuthenticated: true }) => state } });
  return render(<Provider store={store}><MemoryRouter><ProductCard product={value as Product} /></MemoryRouter></Provider>);
};

beforeEach(() => { mocks.updateCart.mockReset(); mocks.updateCart.mockReturnValue({ unwrap: async () => ({}) }); });
afterEach(cleanup);

describe('prix et stock de la carte produit', () => {
  it('affiche un prix et un stock explicites et peut ajouter un produit sans format', async () => {
    show(product);
    expect(screen.getByText(/5\.125/)).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Ajouter Produit test au panier' });
    expect(button.hasAttribute('disabled')).toBe(false);
    await userEvent.setup().click(button);
    expect(mocks.updateCart).toHaveBeenCalledWith({ productId: 'produit-test', quantity: 1, increment: true });
  });

  it('reprend le prix produit pour un format NULL mais préserve un zéro explicite', () => {
    const { rerender } = show({ ...product, variations: [{ _id: 'v1', weight: 'Grand', price: null, countInStock: 2 }] });
    expect(screen.getByText(/5\.125/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Voir les formats de Produit test' }).hasAttribute('disabled')).toBe(false);
    const store = configureStore({ reducer: { user: (state = { user: null, isAuthenticated: false }) => state } });
    rerender(<Provider store={store}><MemoryRouter><ProductCard product={{ ...product, price: 0 }} /></MemoryRouter></Provider>);
    expect(screen.getByText(/0\.000/)).toBeTruthy();
  });

  it('ne fabrique ni prix ni promotion lorsque le prix est inconnu', () => {
    show({ ...product, price: null, originalPrice: 10 });
    expect(screen.getByText('Prix à confirmer')).toBeTruthy();
    expect(screen.queryByText(/0\.000/)).toBeNull();
    expect(screen.queryByText(/100%/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Ajouter Produit test au panier' }).hasAttribute('disabled')).toBe(true);
  });

  it.each([
    { label: 'absents', value: undefined }, { label: 'null', value: null }, { label: 'entrée null', value: [null] },
    { label: 'identifiant avec espaces', value: [{ _id: ' v ', price: 3, countInStock: 2 }] },
    { label: 'identifiants dupliqués', value: [{ _id: 'v', price: 3, countInStock: 2 }, { _id: 'v', price: 5, countInStock: 2 }] },
    { label: 'poids malformé', value: [{ _id: 'v', weight: {}, price: 3, countInStock: 2 }] },
  ])('ne présente pas une offre pour des formats malformés : $label', ({ value }) => {
    show({ ...product, variations: value });
    expect(screen.getByText('Prix à confirmer')).toBeTruthy();
    expect(screen.getByText('Disponibilité à confirmer')).toBeTruthy();
    expect(screen.queryByText('Épuisé')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ajouter Produit test au panier' }).hasAttribute('disabled')).toBe(true);
  });

  it('distingue une rupture réelle d’un stock inconnu', () => {
    const { unmount } = show({ ...product, countInStock: 0 });
    expect(screen.getByText('Épuisé')).toBeTruthy();
    unmount();
    show({ ...product, countInStock: null });
    expect(screen.getByText('Disponibilité à confirmer')).toBeTruthy();
    expect(screen.queryByText('Épuisé')).toBeNull();
  });
});
