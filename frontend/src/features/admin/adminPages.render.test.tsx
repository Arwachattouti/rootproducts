import React from 'react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';

/**
 * Rendu réel (jsdom) des pages du langage v2.
 *
 * Les autres tests de ce dossier analysent la source : utiles pour les
 * garde-fous, ils ne prouvent pas qu'un écran s'affiche et répond. Ici on
 * monte les pages avec des données de démonstration et on vérifie ce que
 * verrait l'utilisateur : les indicateurs, les lignes du tableau, les statuts,
 * l'ouverture des modales et les actions de ligne.
 *
 * Les appels réseau sont simulés au niveau du module de service : aucun
 * `fetch` n'est émis.
 */

const demoUsers = [
  {
    _id: 'u1',
    firstName: 'Salma',
    lastName: 'Trabelsi',
    email: 'salma@example.tn',
    role: 'user',
    isActive: true,
    createdAt: '2026-02-14T10:00:00.000Z',
    address: { city: 'Tunis' },
  },
  {
    _id: 'u2',
    firstName: 'Karim',
    lastName: 'Haddad',
    email: 'karim@example.tn',
    role: 'user',
    isActive: false,
    createdAt: '2026-03-02T09:30:00.000Z',
    address: { city: 'Sousse' },
  },
];

const demoCoupons = [
  {
    _id: 'c1',
    code: 'BIENVENUE10',
    discountType: 'percentage',
    discountValue: 10,
    minOrderValue: 0,
    maxUses: 100,
    usedCount: 87,
    isActive: true,
    expiresAt: null,
  },
  {
    _id: 'c2',
    code: 'PORT-OFFERT',
    discountType: 'fixed',
    discountValue: 5,
    minOrderValue: 25,
    maxUses: 200,
    usedCount: 200,
    isActive: true,
    expiresAt: null,
  },
];

const refetch = vi.fn();
const deleteUser = vi.fn(() => ({ unwrap: () => Promise.resolve() }));
const deleteCoupon = vi.fn(() => ({ unwrap: () => Promise.resolve() }));

vi.mock('../../state/apiService', () => ({
  useGetAllUsersQuery: () => ({ data: demoUsers, isLoading: false, error: undefined, refetch }),
  useUpdateUserMutation: () => [vi.fn(() => ({ unwrap: () => Promise.resolve() }))],
  useDeleteUserMutation: () => [deleteUser, { isLoading: false }],
  useGetCouponsQuery: () => ({ data: demoCoupons, isLoading: false, isError: false, refetch }),
  useCreateCouponMutation: () => [vi.fn(), { isLoading: false }],
  useDeleteCouponMutation: () => [deleteCoupon, { isLoading: false }],
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
  toast: { success: vi.fn(), error: vi.fn() },
}));

// Le shell importe le layout complet (barre latérale, avatar, déconnexion) :
// on isole la page du reste du back-office pour un test centré.
vi.mock('../../components/AdminLayout', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import AdminCustomers from '../../pages/admin/AdminCustomers';
import AdminCoupons from '../../pages/admin/AdminCoupons';

const renderPage = (ui: React.ReactElement) =>
  render(<MemoryRouter>{ui}</MemoryRouter>);

/* Le store n'est pas nécessaire : le service est entièrement simulé. */
const Wrap: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Provider store={{ getState: () => ({}), dispatch: vi.fn(), subscribe: () => () => {} } as never}>
    {children}
  </Provider>
);

// `globals: false` dans la configuration : le nettoyage automatique de
// Testing Library ne s'installe pas, on le fait explicitement.
afterEach(cleanup);

describe('Clients : rendu et interactions', () => {
  beforeEach(() => {
    refetch.mockClear();
    deleteUser.mockClear();
  });

  it('affiche le titre, les indicateurs et les deux clients', () => {
    renderPage(
      <Wrap>
        <AdminCustomers />
      </Wrap>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Annuaire clients' })).toBeInTheDocument();
    expect(screen.getByText('Comptes actifs')).toBeInTheDocument();
    expect(screen.getAllByText('Salma Trabelsi').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Karim Haddad').length).toBeGreaterThan(0);
  });

  it('filtre la liste par état du compte', async () => {
    renderPage(
      <Wrap>
        <AdminCustomers />
      </Wrap>,
    );

    await userEvent.selectOptions(screen.getByLabelText('Filtrer par état du compte'), 'inactive');

    expect(screen.getAllByText('Karim Haddad').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Salma Trabelsi')).toHaveLength(0);
  });

  it('ouvre la fiche client dans une modale accessible', async () => {
    renderPage(
      <Wrap>
        <AdminCustomers />
      </Wrap>,
    );

    await userEvent.click(screen.getAllByLabelText('Ouvrir la fiche de Salma Trabelsi')[0]);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Fiche client')).toBeInTheDocument();
    expect(within(dialog).getByText('Inscrit le 14 février 2026')).toBeInTheDocument();
  });

  it('ne supprime qu’après confirmation et appelle bien le service', async () => {
    renderPage(
      <Wrap>
        <AdminCustomers />
      </Wrap>,
    );

    await userEvent.click(screen.getAllByLabelText('Supprimer Salma Trabelsi')[0]);
    expect(deleteUser).not.toHaveBeenCalled();
    expect(screen.getByText('Supprimer ce client ?')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement' }));
    expect(deleteUser).toHaveBeenCalledWith('u1');
  });
});

describe('Codes promo : rendu et interactions', () => {
  beforeEach(() => {
    deleteCoupon.mockClear();
  });

  it('affiche les statuts calculés (actif, épuisé)', () => {
    renderPage(
      <Wrap>
        <AdminCoupons />
      </Wrap>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Codes promo' })).toBeInTheDocument();
    expect(screen.getAllByText('BIENVENUE10').length).toBeGreaterThan(0);
    // 87/100 → « presque épuisé », 200/200 → « épuisé ».
    expect(screen.getAllByText('Presque épuisé').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Épuisé').length).toBeGreaterThan(0);
  });

  it('filtre par recherche', async () => {
    renderPage(
      <Wrap>
        <AdminCoupons />
      </Wrap>,
    );

    await userEvent.type(screen.getByLabelText('Rechercher un code promo'), 'PORT');

    expect(screen.getAllByText('PORT-OFFERT').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('BIENVENUE10')).toHaveLength(0);
  });

  it('confirme la suppression dans la modale commune', async () => {
    renderPage(
      <Wrap>
        <AdminCoupons />
      </Wrap>,
    );

    await userEvent.click(screen.getAllByLabelText('Supprimer le code BIENVENUE10')[0]);
    expect(deleteCoupon).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement' }));
    expect(deleteCoupon).toHaveBeenCalledWith('c1');
  });
});
