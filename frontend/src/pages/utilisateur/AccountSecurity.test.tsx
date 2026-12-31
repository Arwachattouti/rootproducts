import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Account from './Account';

const mocks = vi.hoisted(() => ({
  logout: vi.fn(), updateProfile: vi.fn(),
  user: { firstName: 'Exemple', lastName: 'Démo', email: 'demo@example.test' },
}));
vi.mock('../../state/apiService', () => ({
  useGetProfileQuery: () => ({ data: mocks.user, isLoading: false, refetch: vi.fn() }),
  useGetUserOrdersQuery: () => ({ data: [], isLoading: false }),
  useUpdateProfileMutation: () => [mocks.updateProfile, { isLoading: false }],
  useLogoutMutation: () => [mocks.logout],
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('espace compte : actions de sécurité honnêtes', () => {
  it('propose la réinitialisation existante et une demande de contact sans fausse suppression', async () => {
    render(<MemoryRouter><Account /></MemoryRouter>);
    await userEvent.setup().click(screen.getAllByRole('button', { name: 'Sécurité' })[0]);
    expect(screen.getByRole('link', { name: 'Demander un lien de réinitialisation' }).getAttribute('href')).toBe('/forgot-password');
    expect(screen.getByRole('link', { name: 'Contacter la boutique' }).getAttribute('href')).toBe('/contact');
    expect(screen.getByText(/suppression en ligne n’est pas disponible/i)).toBeTruthy();
    expect(screen.getByText(/liste des autres sessions n’est pas disponible/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /supprimer mon compte/i })).toBeNull();
    expect(screen.queryByText(/mot de passe mis à jour/i)).toBeNull();
    expect(mocks.logout).not.toHaveBeenCalled();
    expect(mocks.updateProfile).not.toHaveBeenCalled();
  });
});
