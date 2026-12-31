import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../../types';
import Products from './Products';

const state = vi.hoisted(() => ({ products: [] as unknown[] }));
vi.mock('../../state/apiService', () => ({ useGetProductsQuery: () => ({ data: state.products, isLoading: false }) }));
vi.mock('../../components/ProductCard', () => ({ default: ({ product }: { product: Product }) => <article data-testid="produit">{product.name}</article> }));

const base = { description: 'Description', category: 'test', images: [], countInStock: 2, origin: 'Tunis', ingredients: [], benefits: [], rating: 0, reviewCount: 0 };
const ids = () => screen.queryAllByTestId('produit').map((node) => node.textContent);
const show = () => render(<HelmetProvider><MemoryRouter><Products /></MemoryRouter></HelmetProvider>);

beforeEach(() => {
  state.products = [
    { ...base, _id: 'malformed', name: 'Formats inconnus', price: 2, variations: [null] },
    { ...base, _id: 'free', name: 'Gratuit', price: 0, variations: [] },
    { ...base, _id: 'fallback', name: 'Prix repris', price: 5, variations: [{ _id: 'v', price: null, originalPrice: 10, countInStock: 2 }] },
    { ...base, _id: 'high', name: 'Prix élevé', price: 12, variations: [] },
    { ...base, _id: 'unknown', name: 'Prix inconnu', price: null, originalPrice: 10, variations: [] },
    { ...base, _id: 'out', name: 'Rupture format', price: 7, countInStock: 10, variations: [{ _id: 'v', price: 7, countInStock: 0 }] },
  ];
});
afterEach(cleanup);

describe('prix et stocks du catalogue', () => {
  it('garde visibles les données inconnues et les trie après les prix connus', async () => {
    show();
    expect(ids()).toHaveLength(6);
    expect(screen.getAllByText('12.000 DT').length).toBeGreaterThan(0);
    await userEvent.setup().selectOptions(screen.getByLabelText('Trier les produits'), 'price-asc');
    expect(ids()).toEqual(['Gratuit', 'Prix repris', 'Rupture format', 'Prix élevé', 'Formats inconnus', 'Prix inconnu']);
    await userEvent.setup().selectOptions(screen.getByLabelText('Trier les produits'), 'price-desc');
    expect(ids()).toEqual(['Prix élevé', 'Rupture format', 'Prix repris', 'Gratuit', 'Formats inconnus', 'Prix inconnu']);
  });

  it('ne traite pas les prix inconnus comme gratuits lorsqu’un filtre est actif', () => {
    show();
    fireEvent.change(screen.getByLabelText('Prix maximum'), { target: { value: '6' } });
    expect(ids()).toEqual(['Gratuit', 'Prix repris']);
  });

  it('filtre sur les stocks et promotions réellement connus', async () => {
    show();
    const actor = userEvent.setup();
    await actor.click(screen.getByRole('button', { name: 'Afficher seulement les produits en stock' }));
    expect(ids()).toEqual(['Gratuit', 'Prix repris', 'Prix élevé', 'Prix inconnu']);
    await actor.click(screen.getByRole('button', { name: 'Afficher seulement les produits en promotion' }));
    expect(ids()).toEqual(['Prix repris']);
  });

  it('désactive le filtre de prix si aucun prix exploitable ne reste', () => {
    state.products = [{ ...base, _id: 'unknown', name: 'Prix inconnu', price: null, variations: [] }];
    show();
    expect(ids()).toEqual(['Prix inconnu']);
    expect(screen.getByLabelText('Prix maximum').hasAttribute('disabled')).toBe(true);
    expect(screen.getAllByText('Non renseigné').length).toBeGreaterThan(0);
  });
});
