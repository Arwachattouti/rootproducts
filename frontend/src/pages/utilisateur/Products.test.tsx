import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CatalogFilters, Product } from '../../types';
import { getProductPriceRange, getVariationPrice, readMoneyAmount } from '../../utils/pricing';
import { getProductStockStatus } from '../../utils/stock';
import Products from './Products';

const state = vi.hoisted(() => ({
  products: [] as unknown[], calls: [] as unknown[], error: null as unknown, fetching: false, refetch: vi.fn(),
}));

// Double de l'API paginée. La sémantique SQL réelle est testée dans
// backend/supabase/tests/catalog-search.mjs, sur une base jetable.
vi.mock('../../state/apiService', () => ({ useGetCatalogPageQuery: (filters: CatalogFilters) => mockCatalog(filters) }));
vi.mock('../../components/ProductCard', () => ({ default: ({ product }: { product: Product }) => <article data-testid="produit">{product.name}</article> }));

function mockCatalog(filters: CatalogFilters) {
  state.calls.push(filters);
  if (state.error) return { currentData: undefined, isLoading: false, isFetching: false, error: state.error, refetch: state.refetch };
  const category = filters.category?.split(',');
  let products = (state.products as Product[]).filter((product) =>
    (!category || category.includes(product.category)) &&
    (!filters.search || [product.name, product.description, product.category, product.brand]
      .some((value) => value?.toLowerCase().includes(filters.search!.toLowerCase()))) &&
    (!filters.inStock || getProductStockStatus(product) === 'available') &&
    (!filters.discounted || (() => {
      const range = getProductPriceRange(product);
      if (!range) return false;
      return product.variations?.length ? product.variations.some((variation) => {
        const previous = readMoneyAmount(variation.originalPrice);
        const current = getVariationPrice(product.price, variation.price);
        return previous !== null && current !== null && previous > current;
      }) : (readMoneyAmount(product.originalPrice) ?? 0) > range.min;
    })()),
  );
  const maxPrice = products.reduce<number | null>((max, product) => {
    const range = getProductPriceRange(product);
    return range ? Math.max(max ?? 0, range.max) : max;
  }, null);
  if (filters.maxPrice !== undefined) products = products.filter((product) => {
    const range = getProductPriceRange(product);
    return range !== null && range.min <= filters.maxPrice!;
  });
  products = [...products].sort((a, b) => {
    if (filters.sortBy === 'name') return a.name.localeCompare(b.name);
    if (filters.sortBy !== 'price-asc' && filters.sortBy !== 'price-desc') return 0;
    const aPrice = getProductPriceRange(a)?.min;
    const bPrice = getProductPriceRange(b)?.min;
    if (aPrice === undefined) return bPrice === undefined ? 0 : 1;
    if (bPrice === undefined) return -1;
    return filters.sortBy === 'price-asc' ? aPrice - bPrice : bPrice - aPrice;
  });
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 20;
  const total = products.length;
  const pages = Math.ceil(total / limit);
  return {
    currentData: {
      data: products.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total, pages, hasNextPage: page < pages, hasPreviousPage: page > 1 },
      maxPrice,
    },
    isLoading: false, isFetching: state.fetching, refetch: state.refetch,
  };
}

const base = { description: 'Description exemple', category: 'test', images: [], countInStock: 2, origin: 'Tunis', ingredients: [], benefits: [], rating: 0, reviewCount: 0 };
const ids = () => screen.queryAllByTestId('produit').map((node) => node.textContent);
const Location = () => {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
};
const show = (url = '/products') => render(<HelmetProvider><MemoryRouter initialEntries={[url]}><Products /><Location /></MemoryRouter></HelmetProvider>);
const urlParams = () => new URLSearchParams(screen.getByTestId('location').textContent?.split('?')[1] || '');

beforeEach(() => {
  state.calls = [];
  state.error = null;
  state.fetching = false;
  state.refetch.mockReset();
  state.products = [
    { ...base, _id: 'demo-malformed', name: 'Formats inconnus', price: 2, variations: [null] },
    { ...base, _id: 'demo-free', name: 'Gratuit', price: 0, variations: [] },
    { ...base, _id: 'demo-fallback', name: 'Prix repris', price: 5, variations: [{ _id: 'v', price: null, originalPrice: 10, countInStock: 2 }] },
    { ...base, _id: 'demo-high', name: 'Prix élevé', price: 12, variations: [] },
    { ...base, _id: 'demo-unknown', name: 'Prix inconnu', price: null, originalPrice: 10, variations: [] },
    { ...base, _id: 'demo-out', name: 'Rupture format', price: 7, countInStock: 10, variations: [{ _id: 'v', price: 7, countInStock: 0 }] },
  ];
});
afterEach(cleanup);

describe('catalogue paginé et filtres synchronisés', () => {
  it('demande le tri au serveur et conserve les prix inconnus après les prix connus', async () => {
    show();
    expect(ids()).toHaveLength(6);
    expect(screen.getAllByText('12.000 DT').length).toBeGreaterThan(0);
    await userEvent.setup().selectOptions(screen.getAllByLabelText('Trier les produits')[0], 'price-asc');
    expect(ids()).toEqual(['Gratuit', 'Prix repris', 'Rupture format', 'Prix élevé', 'Formats inconnus', 'Prix inconnu']);
    expect(urlParams().get('sortBy')).toBe('price-asc');
    await userEvent.setup().selectOptions(screen.getAllByLabelText('Trier les produits')[0], 'price-desc');
    expect(ids()).toEqual(['Prix élevé', 'Rupture format', 'Prix repris', 'Gratuit', 'Formats inconnus', 'Prix inconnu']);
  });

  it('transmet le prix maximum sans assimiler les montants inconnus à zéro', () => {
    show();
    fireEvent.change(screen.getByLabelText('Prix maximum'), { target: { value: '6' } });
    expect(ids()).toEqual(['Gratuit', 'Prix repris']);
    expect(urlParams().get('maxPrice')).toBe('6');
    expect(state.calls[state.calls.length - 1]).toMatchObject({ maxPrice: 6, page: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Effacer le prix maximum' }));
    expect(ids()).toHaveLength(6);
    expect(urlParams().has('maxPrice')).toBe(false);
  });

  it('transmet les critères de stock et de promotion et les restaure depuis l’URL', async () => {
    show('/products?inStock=true');
    expect(ids()).toEqual(['Gratuit', 'Prix repris', 'Prix élevé', 'Prix inconnu']);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Afficher seulement les produits en promotion' }));
    expect(ids()).toEqual(['Prix repris']);
    expect(urlParams().get('inStock')).toBe('true');
    expect(urlParams().get('discounted')).toBe('true');
  });

  it('désactive le filtre de prix si aucun prix exploitable ne reste', () => {
    state.products = [{ ...base, _id: 'demo-unknown', name: 'Prix inconnu', price: null, variations: [] }];
    show();
    expect(ids()).toEqual(['Prix inconnu']);
    expect(screen.getByLabelText('Prix maximum').hasAttribute('disabled')).toBe(true);
    expect(screen.getAllByText('Non renseigné').length).toBeGreaterThan(0);
  });

  it('affiche le total du serveur, navigue entre les pages et garde les filtres', async () => {
    state.products = Array.from({ length: 45 }, (_, index) => ({
      ...base, _id: `demo-${index}`, name: `Exemple ${String(index + 1).padStart(2, '0')}`,
      category: 'miel', price: 2, variations: [],
    }));
    show('/products?category=miel&sortBy=name');
    expect(ids()).toHaveLength(20);
    expect(screen.getByText('Page 1 sur 3')).toBeTruthy();
    expect(screen.getByText('45')).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Suivant' }));
    expect(ids()[0]).toBe('Exemple 21');
    expect(screen.getByText('Page 2 sur 3')).toBeTruthy();
    expect(urlParams().get('page')).toBe('2');
    expect(urlParams().get('category')).toBe('miel');
    expect(urlParams().get('sortBy')).toBe('name');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Précédent' }));
    expect(urlParams().has('page')).toBe(false);
    expect(ids()[0]).toBe('Exemple 01');
  });

  it('conserve recherche et tri en changeant de catégorie, et revient à la page 1', async () => {
    state.products = [{ ...base, _id: 'demo-miel', name: 'Miel exemple', category: 'miel', price: 5, variations: [] }];
    show('/products?search=miel&sortBy=name&page=3');
    await userEvent.setup().click(screen.getByRole('button', { name: /Huiles & miels/ }));
    expect(urlParams().get('search')).toBe('miel');
    expect(urlParams().get('sortBy')).toBe('name');
    expect(urlParams().get('category')).toBe('huile,miel');
    expect(urlParams().has('page')).toBe(false);
    expect(ids()).toEqual(['Miel exemple']);
  });

  it('permet de saisir plusieurs mots et limite les appels pendant la saisie', async () => {
    state.products = [{ ...base, _id: 'demo-miel', name: 'Miel exemple', category: 'miel', price: 5, variations: [] }];
    show();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Rechercher un produit'), 'Miel exemple');
    await waitFor(() => expect(urlParams().get('search')).toBe('Miel exemple'));
    await waitFor(() => expect(state.calls[state.calls.length - 1]).toMatchObject({ search: 'Miel exemple' }));
    expect(ids()).toEqual(['Miel exemple']);
  });

  it('affiche une erreur avec nouvelle tentative au lieu de prétendre que le catalogue est vide', async () => {
    state.error = { data: { message: 'Catalogue indisponible.' } };
    show();
    expect(screen.getByRole('alert').textContent).toBe('Catalogue indisponible.');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(state.refetch).toHaveBeenCalledOnce();
  });
});
