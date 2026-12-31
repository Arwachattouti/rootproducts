import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Newsletter from './Newsletter';

const mocks = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock('../state/apiService', () => ({ useRequestNewsletterInfoMutation: () => [mocks.send, { isLoading: false }] }));

beforeEach(() => {
  vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
  mocks.send.mockReset();
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe('newsletter : demande de contact, pas abonnement', () => {
  it('explique la limite et refuse une soumission forcée sans accord de contact', () => {
    render(<Newsletter />);
    expect(screen.getByText(/newsletter n’est pas encore active/i)).toBeTruthy();
    expect(screen.getByText(/ne constitue pas un abonnement|ne crée pas d’abonnement/i)).toBeTruthy();
    expect(screen.queryByText(/désinscription possible/i)).toBeNull();
    fireEvent.submit(screen.getByRole('button', { name: 'Envoyer ma demande' }).closest('form')!);
    expect(screen.getByRole('alert').textContent).toMatch(/Confirmez/);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it('envoie une demande explicite et ignore une ancienne réponse annonçant un abonnement', async () => {
    mocks.send.mockReturnValue({ unwrap: async () => ({ success: true, message: 'Inscription enregistrée.' }) });
    render(<Newsletter />);
    const actor = userEvent.setup();
    await actor.type(screen.getByLabelText('Votre adresse email'), 'exemple@example.test');
    await actor.click(screen.getByRole('checkbox', { name: /J’accepte d’être recontacté/ }));
    await actor.click(screen.getByRole('button', { name: 'Envoyer ma demande' }));
    await waitFor(() => expect(mocks.send).toHaveBeenCalledWith({ email: 'exemple@example.test', website: '', consentToContact: true }));
    expect((await screen.findByRole('status')).textContent).toMatch(/Aucun abonnement.*confirmé/i);
    expect(screen.queryByText('Inscription enregistrée.')).toBeNull();
  });

  it('ne donne pas de faux succès si le service répond en erreur ou mal', async () => {
    mocks.send.mockReturnValue({ unwrap: async () => ({ success: false }) });
    render(<Newsletter />);
    const actor = userEvent.setup();
    await actor.type(screen.getByLabelText('Votre adresse email'), 'exemple@example.test');
    await actor.click(screen.getByRole('checkbox', { name: /J’accepte d’être recontacté/ }));
    await actor.click(screen.getByRole('button', { name: 'Envoyer ma demande' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Réponse du service invalide/);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('ne permet pas de saisir de données personnelles dans l’aperçu isolé', () => {
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
    render(<Newsletter />);
    expect(screen.getByRole('status').textContent).toMatch(/N’y saisissez aucune donnée personnelle/);
    expect(screen.queryByLabelText('Votre adresse email')).toBeNull();
    expect(mocks.send).not.toHaveBeenCalled();
  });
});
