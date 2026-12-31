import { configureStore } from '@reduxjs/toolkit';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Header from './Header';
import Footer from './Footer';

vi.mock('../state/apiService', () => ({
  useGetProductsQuery: () => ({ data: [] }),
  useGetCartQuery: () => ({ data: { items: [] } }),
  useLogoutMutation: () => [vi.fn(), { isLoading: false }],
}));
vi.mock('../state/slices/userSlice', () => ({ selectUser: (state: { user: unknown }) => state.user }));

const Location = () => <span data-testid="location">{useLocation().pathname}</span>;

const renderHeader = (authenticated = false, role = 'customer') => {
  const store = configureStore({
    reducer: {
      user: (state = {
        isAuthenticated: authenticated,
        isLoading: false,
        user: authenticated ? { firstName: 'Amira', lastName: 'Ben Ali', role } : null,
      }) => state,
    },
  });
  return render(<Provider store={store}><MemoryRouter><Header /><Location /></MemoryRouter></Provider>);
};

afterEach(() => cleanup());

describe('navigation et espace client', () => {
  it('remplace Carte par Notre histoire dans la navigation principale', () => {
    renderHeader();
    const navigation = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(navigation).getByRole('link', { name: 'Accueil' }).getAttribute('href')).toBe('/');
    expect(within(navigation).getByRole('link', { name: /Nos produits/ }).getAttribute('href')).toBe('/products');
    expect(within(navigation).getByRole('link', { name: 'Blog' }).getAttribute('href')).toBe('/blog');
    expect(within(navigation).getByRole('link', { name: 'Notre histoire' }).getAttribute('href')).toBe('/about');
    expect(within(navigation).getAllByRole('link').map((link) => link.textContent?.trim())).toEqual([
      'Accueil', 'Nos produits', 'Notre histoire', 'Blog', 'Partenaires',
    ]);
    expect(within(navigation).queryByRole('link', { name: 'Carte' })).toBeNull();
    expect(within(navigation).queryByText(/producteurs|ateliers|contact|conseils/i)).toBeNull();
    expect(screen.getByRole('link', { name: 'Devenir producteur partenaire' }).getAttribute('href')).toBe('/partenaires');
    expect(screen.getByRole('img', { name: 'ROOT history' }).getAttribute('src')).toBe('/images/logo-root-history.png');
  });

  it('ouvre chaque lien de la navigation sur ordinateur et mobile', async () => {
    const user = userEvent.setup();
    renderHeader();
    const links = [
      ['Accueil', '/'],
      ['Nos produits', '/products'],
      ['Notre histoire', '/about'],
      ['Blog', '/blog'],
      ['Partenaires', '/partenaires'],
    ];

    const desktop = screen.getByRole('navigation', { name: 'Navigation principale' });
    for (const [name, path] of links) {
      await user.click(within(desktop).getByRole('link', { name }));
      expect(screen.getByTestId('location').textContent).toBe(path);
    }

    for (const [name, path] of links) {
      await user.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
      const mobile = screen.getByRole('navigation', { name: 'Navigation mobile' });
      await user.click(within(mobile).getByRole('link', { name }));
      expect(screen.getByTestId('location').textContent).toBe(path);
      expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
    }
  });

  it('regroupe Contact avec Connexion et Inscription pour les visiteurs sur ordinateur', async () => {
    const user = userEvent.setup();
    renderHeader();
    const account = screen.getByRole('button', { name: 'Espace client' });
    expect(screen.queryByRole('link', { name: 'Contact' })).toBeNull();
    expect(account.getAttribute('aria-expanded')).toBe('false');

    await user.click(account);
    const links = screen.getByRole('navigation', { name: 'Liens de l’espace client' });
    expect(within(links).getByRole('link', { name: 'Contact' }).getAttribute('href')).toBe('/contact');
    expect(within(links).getByRole('link', { name: 'Connexion' }).getAttribute('href')).toBe('/login');
    expect(within(links).getByRole('link', { name: 'Inscription' }).getAttribute('href')).toBe('/register');
    expect(account.getAttribute('aria-expanded')).toBe('true');

    await user.click(within(links).getByRole('link', { name: 'Contact' }));
    expect(screen.getByTestId('location').textContent).toBe('/contact');
    expect(account.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('navigation', { name: 'Liens de l’espace client' })).toBeNull();
  });

  it('propose les mêmes liens dans le menu mobile et ferme le menu avec Échap', async () => {
    const user = userEvent.setup();
    renderHeader();
    const open = screen.getByRole('button', { name: 'Ouvrir le menu' });
    await user.click(open);

    const drawer = screen.getByRole('dialog', { name: 'Menu' });
    const navigation = within(drawer).getByRole('navigation', { name: 'Navigation mobile' });
    expect(within(navigation).getByRole('link', { name: 'Blog' }).getAttribute('href')).toBe('/blog');
    expect(within(navigation).getByRole('link', { name: 'Notre histoire' }).getAttribute('href')).toBe('/about');
    expect(within(navigation).getAllByRole('link').map((link) => link.textContent?.trim())).toEqual([
      'Accueil', 'Nos produits', 'Notre histoire', 'Blog', 'Partenaires',
    ]);
    expect(within(navigation).queryByRole('link', { name: 'Carte' })).toBeNull();
    expect(within(navigation).queryByText(/producteurs|ateliers|contact|conseils/i)).toBeNull();
    const account = within(drawer).getByRole('navigation', { name: 'Espace client mobile' });
    expect(within(account).getByRole('link', { name: 'Contact' }).getAttribute('href')).toBe('/contact');
    expect(within(account).getByRole('link', { name: 'Connexion' }).getAttribute('href')).toBe('/login');
    expect(within(account).getByRole('link', { name: 'Inscription' }).getAttribute('href')).toBe('/register');
    expect(open.getAttribute('aria-expanded')).toBe('true');

    within(account).getByRole('link', { name: 'Connexion' }).focus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
    expect(open.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(open);
  });

  it('place Contact dans le compte connecté sur ordinateur et mobile', async () => {
    const user = userEvent.setup();
    renderHeader(true, 'admin');
    const accountButton = screen.getByRole('button', { name: 'Espace client' });
    await user.click(accountButton);
    const links = screen.getByRole('navigation', { name: 'Liens de l’espace client' });
    expect(within(links).getByRole('link', { name: 'Mon compte' }).getAttribute('href')).toBe('/account');
    expect(within(links).getByRole('link', { name: 'Administration' }).getAttribute('href')).toBe('/admin');
    expect(within(links).getByRole('link', { name: 'Contact' }).getAttribute('href')).toBe('/contact');
    expect(within(links).getByRole('button', { name: 'Déconnexion' })).toBeTruthy();
    expect(within(links).queryByRole('link', { name: 'Connexion' })).toBeNull();
    expect(within(links).queryByRole('link', { name: 'Inscription' })).toBeNull();
    within(links).getByRole('link', { name: 'Contact' }).focus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('navigation', { name: 'Liens de l’espace client' })).toBeNull();
    expect(document.activeElement).toBe(accountButton);

    await user.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    const drawer = screen.getByRole('dialog', { name: 'Menu' });
    const account = within(drawer).getByRole('navigation', { name: 'Espace client mobile' });
    expect(within(account).getByRole('link', { name: 'Mon compte' }).getAttribute('href')).toBe('/account');
    expect(within(account).getByRole('link', { name: 'Administration' }).getAttribute('href')).toBe('/admin');
    expect(within(account).getByRole('link', { name: 'Contact' }).getAttribute('href')).toBe('/contact');
    expect(within(account).getByRole('button', { name: 'Déconnexion' })).toBeTruthy();
    await user.click(within(account).getByRole('link', { name: 'Contact' }));
    expect(screen.getByTestId('location').textContent).toBe('/contact');
    expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
  });

  it('met aussi Notre histoire dans la navigation du pied de page, sans doublon', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);
    const navigation = screen.getByRole('heading', { name: 'Navigation' }).parentElement!;
    expect(within(navigation).getByRole('link', { name: 'Blog' }).getAttribute('href')).toBe('/blog');
    expect(within(navigation).getByRole('link', { name: 'Notre histoire' }).getAttribute('href')).toBe('/about');
    expect(within(navigation).getAllByRole('link').slice(0, 4).map((link) => link.textContent?.trim())).toEqual([
      'Accueil', 'Nos produits', 'Notre histoire', 'Blog',
    ]);
    expect(within(navigation).queryByRole('link', { name: 'Carte' })).toBeNull();
    expect(screen.getAllByRole('link', { name: 'Notre histoire' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Nous contacter' }).getAttribute('href')).toBe('/contact');
  });
});
