import { configureStore } from '@reduxjs/toolkit';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Header from './Header';
import Footer from './Footer';

vi.mock('../state/apiService', () => ({
  useGetProductsQuery: () => ({ data: [] }),
  useGetCartQuery: () => ({ data: { items: [] } }),
  useLogoutMutation: () => [vi.fn(), { isLoading: false }],
}));
vi.mock('../state/slices/userSlice', () => ({ selectUser: (state: { user: unknown }) => state.user }));

const renderHeader = (authenticated = false) => {
  const store = configureStore({
    reducer: {
      user: (state = {
        isAuthenticated: authenticated,
        isLoading: false,
        user: authenticated ? { firstName: 'Amira', lastName: 'Ben Ali', role: 'customer' } : null,
      }) => state,
    },
  });
  return render(<Provider store={store}><MemoryRouter><Header /></MemoryRouter></Provider>);
};

afterEach(() => cleanup());

describe('navigation et logo', () => {
  it('affiche le nouveau logo et les liens demandés sur ordinateur', () => {
    renderHeader();
    const navigation = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(navigation).getByRole('link', { name: 'Accueil' }).getAttribute('href')).toBe('/');
    expect(within(navigation).getByRole('link', { name: /Nos produits/ }).getAttribute('href')).toBe('/products');
    expect(within(navigation).getByRole('link', { name: 'Blog' }).getAttribute('href')).toBe('/blog');
    expect(within(navigation).getByRole('link', { name: 'Carte' }).getAttribute('href')).toBe('/carte');
    expect(within(navigation).queryByText(/producteurs|ateliers|contact|conseils/i)).toBeNull();
    expect(screen.getByRole('link', { name: 'Contact' }).getAttribute('href')).toBe('/contact');
    expect(screen.getByRole('link', { name: 'Connexion' }).getAttribute('href')).toBe('/login');
    expect(screen.getByRole('link', { name: 'Inscription' }).getAttribute('href')).toBe('/register');
    expect(screen.getByRole('img', { name: 'ROOT history' }).getAttribute('src')).toBe('/images/logo-root-history.png');
  });

  it('propose les mêmes liens et les accès au compte dans le menu mobile', async () => {
    const user = userEvent.setup();
    renderHeader();
    const open = screen.getByRole('button', { name: 'Ouvrir le menu' });
    await user.click(open);

    const drawer = screen.getByRole('dialog', { name: 'Menu' });
    const navigation = within(drawer).getByRole('navigation', { name: 'Navigation mobile' });
    expect(within(navigation).getByRole('link', { name: 'Blog' }).getAttribute('href')).toBe('/blog');
    expect(within(navigation).queryByText(/producteurs|ateliers|contact|conseils/i)).toBeNull();
    expect(within(drawer).getByRole('link', { name: 'Contact' }).getAttribute('href')).toBe('/contact');
    expect(within(drawer).getByRole('link', { name: 'Connexion' }).getAttribute('href')).toBe('/login');
    expect(within(drawer).getByRole('link', { name: 'Inscription' }).getAttribute('href')).toBe('/register');
    expect(open.getAttribute('aria-expanded')).toBe('true');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
    expect(open.getAttribute('aria-expanded')).toBe('false');
  });

  it('remplace connexion et inscription par le compte pour les utilisateurs connectés', async () => {
    const user = userEvent.setup();
    renderHeader(true);
    expect(screen.queryByRole('link', { name: 'Connexion' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Inscription' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    const drawer = screen.getByRole('dialog', { name: 'Menu' });
    expect(within(drawer).getByRole('link', { name: 'Mon compte' }).getAttribute('href')).toBe('/account');
    expect(within(drawer).getByRole('button', { name: 'Déconnexion' })).toBeTruthy();
  });

  it('garde le pied de page cohérent sans supprimer l’accès au contact', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);
    const navigation = screen.getByRole('heading', { name: 'Navigation' }).parentElement!;
    expect(within(navigation).getByRole('link', { name: 'Blog' }).getAttribute('href')).toBe('/blog');
    expect(within(navigation).queryByText(/producteurs|ateliers|contact|conseils/i)).toBeNull();
    expect(screen.getByRole('link', { name: 'Nous contacter' }).getAttribute('href')).toBe('/contact');
  });
});
