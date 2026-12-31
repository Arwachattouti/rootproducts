import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Account from './Account';

const mocks = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
  profileError: null as unknown,
  orders: [] as unknown,
  ordersError: null as unknown,
  updateProfile: vi.fn(),
  refetchProfile: vi.fn(),
  refetchOrders: vi.fn(),
  logout: vi.fn(),
}));
vi.mock('../../state/apiService', () => ({
  useGetProfileQuery: () => ({ data: mocks.profile, isLoading: false, error: mocks.profileError, refetch: mocks.refetchProfile }),
  useGetUserOrdersQuery: () => ({ data: mocks.orders, isLoading: false, error: mocks.ordersError, refetch: mocks.refetchOrders }),
  useUpdateProfileMutation: () => [mocks.updateProfile, { isLoading: false }],
  useLogoutMutation: () => [mocks.logout],
}));

beforeEach(() => {
  mocks.profile = { firstName: 'Exemple', lastName: 'Démo', email: 'exemple@example.test' };
  mocks.profileError = null;
  mocks.orders = [];
  mocks.ordersError = null;
  mocks.updateProfile.mockImplementation(() => ({ unwrap: async () => mocks.profile }));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const show = () => render(<MemoryRouter><Account /></MemoryRouter>);

describe('profil : données préservées et états honnêtes', () => {
  it('envoie seulement le champ modifié sans inventer ni écraser une adresse absente', async () => {
    show();
    const actor = userEvent.setup();
    expect((screen.getByLabelText('Pays') as HTMLInputElement).value).toBe('');
    await actor.click(screen.getByRole('button', { name: 'Modifier' }));
    await actor.clear(screen.getByLabelText('Prénom'));
    await actor.type(screen.getByLabelText('Prénom'), 'Autre Exemple');
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    await waitFor(() => expect(mocks.updateProfile).toHaveBeenCalledWith({ firstName: 'Autre Exemple' }));
    expect(mocks.refetchProfile).toHaveBeenCalled();
  });

  it('envoie un effacement explicitement demandé sans modifier le reste de l’adresse', async () => {
    mocks.profile = { ...mocks.profile, address: { street: 'Rue exemple', city: 'Ville exemple', postalCode: '1234', country: 'Tunisie' } };
    show();
    const actor = userEvent.setup();
    await actor.click(screen.getByRole('button', { name: 'Modifier' }));
    await actor.clear(screen.getByLabelText('Rue et Numéro'));
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    await waitFor(() => expect(mocks.updateProfile).toHaveBeenCalledWith({ address: { street: '' } }));
  });

  it('annuler abandonne la saisie et ne contacte pas le service', async () => {
    show();
    const actor = userEvent.setup();
    await actor.click(screen.getByRole('button', { name: 'Modifier' }));
    await actor.clear(screen.getByLabelText('Prénom'));
    await actor.type(screen.getByLabelText('Prénom'), 'Autre');
    await actor.click(screen.getByRole('button', { name: 'Annuler' }));
    await actor.click(screen.getByRole('button', { name: 'Modifier' }));
    expect((screen.getByLabelText('Prénom') as HTMLInputElement).value).toBe('Exemple');
    expect(mocks.updateProfile).not.toHaveBeenCalled();
  });

  it('une actualisation pendant la saisie ne fait pas réécrire un champ non modifié', async () => {
    mocks.profile = { ...mocks.profile, phone: '20123456' };
    const view = show();
    const actor = userEvent.setup();
    await actor.click(screen.getByRole('button', { name: 'Modifier' }));
    await actor.clear(screen.getByLabelText('Prénom'));
    await actor.type(screen.getByLabelText('Prénom'), 'Autre Exemple');
    mocks.profile = { ...mocks.profile, phone: '29123456' };
    view.rerender(<MemoryRouter><Account /></MemoryRouter>);
    expect((screen.getByLabelText('Téléphone') as HTMLInputElement).value).toBe('20123456');
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    await waitFor(() => expect(mocks.updateProfile).toHaveBeenCalledWith({ firstName: 'Autre Exemple' }));
  });

  it('propose de réessayer plutôt que d’afficher un profil vide si le chargement échoue', async () => {
    mocks.profile = null;
    mocks.profileError = { status: 503 };
    show();
    expect(screen.getByRole('alert').textContent).toMatch(/Impossible de charger votre profil/);
    expect(screen.queryByRole('button', { name: 'Modifier' })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(mocks.refetchProfile).toHaveBeenCalled();
  });

  it('ne présente pas une erreur de commandes comme un historique vide', async () => {
    mocks.orders = undefined;
    mocks.ordersError = { status: 503 };
    show();
    const actor = userEvent.setup();
    await actor.click(screen.getAllByRole('button', { name: 'Commandes' })[0]);
    expect(screen.getByRole('alert').textContent).toMatch(/Impossible de charger vos commandes/);
    expect(screen.queryByText('Aucune commande')).toBeNull();
    await actor.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(mocks.refetchOrders).toHaveBeenCalled();
  });

  it('précise la limite de l’historique lorsque la liste est disponible', async () => {
    show();
    await userEvent.setup().click(screen.getAllByRole('button', { name: 'Commandes' })[0]);
    expect(screen.getByText(/20 commandes récentes/)).toBeTruthy();
    expect(screen.getByText('Aucune commande')).toBeTruthy();
    expect(screen.queryByText('Vue complète →')).toBeNull();
  });
});
