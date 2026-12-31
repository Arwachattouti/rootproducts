import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ForgotPassword from './ForgotPassword';

const state = vi.hoisted(() => ({ fails: false, sent: vi.fn() }));
vi.mock('../../state/apiService', () => ({
  useRequestPasswordResetMutation: () => [
    (body: unknown) => ({ unwrap: async () => {
      state.sent(body);
      if (state.fails) throw new Error('Réseau indisponible');
      return { success: true };
    } }),
    { isLoading: false, error: state.fails ? { status: 'FETCH_ERROR' } : undefined },
  ],
}));

beforeEach(() => { state.fails = false; state.sent.mockReset(); });
afterEach(cleanup);

describe('demande de réinitialisation', () => {
  it('ne garantit pas qu’un e-mail a été envoyé lorsque le service peut être indisponible', async () => {
    render(<MemoryRouter><ForgotPassword /></MemoryRouter>);
    const actor = userEvent.setup();
    await actor.type(screen.getByLabelText('Adresse e-mail'), 'demo@example.test');
    await actor.click(screen.getByRole('button', { name: 'Recevoir un lien' }));
    expect(state.sent).toHaveBeenCalledWith({ email: 'demo@example.test' });
    expect(screen.getByRole('status').textContent).toMatch(/si.*envoi d’e-mails est disponible/i);
  });
  it('ne signale pas un envoi réussi lors d’une erreur de réseau', async () => {
    state.fails = true;
    render(<MemoryRouter><ForgotPassword /></MemoryRouter>);
    const actor = userEvent.setup();
    await actor.type(screen.getByLabelText('Adresse e-mail'), 'demo@example.test');
    await actor.click(screen.getByRole('button', { name: 'Recevoir un lien' }));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('alert').textContent).toMatch(/n’a pas pu être envoyée/i);
    expect(screen.getByRole('button', { name: 'Recevoir un lien' })).toBeTruthy();
  });
});
