import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Register from './Register';

const mocks = vi.hoisted(() => ({ register: vi.fn() }));
vi.mock('../../state/apiService', () => ({ useRegisterMutation: () => [mocks.register, { isLoading: false }] }));
vi.mock('../../state/slices/userSlice', () => ({ selectUser: vi.fn() }));
vi.mock('react-redux', () => ({ useSelector: () => ({ isAuthenticated: false }) }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('inscription tant que les textes juridiques ne sont pas disponibles', () => {
  it('annonce la suspension et ne transmet pas le formulaire, même lors d’une soumission forcée', () => {
    render(<MemoryRouter><Register /></MemoryRouter>);
    expect(screen.getByRole('status').textContent).toContain('création de compte est suspendue');
    const button = screen.getByRole('button', { name: 'Créer mon compte' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByLabelText('Adresse email').matches(':disabled')).toBe(true);
    expect(screen.getByLabelText('Mot de passe').matches(':disabled')).toBe(true);
    fireEvent.submit(button.closest('form')!);
    expect(mocks.register).not.toHaveBeenCalled();
    expect(screen.queryByText(/j'accepte les conditions/i)).toBeNull();
  });
});
