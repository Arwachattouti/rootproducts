import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminSettings from './AdminSettings';

const state = vi.hoisted(() => ({
  query: {} as Record<string, unknown>,
  save: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock('../../components/AdminLayout', () => ({ AdminShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('../../state/apiService', () => ({
  useGetSettingsQuery: () => ({ ...state.query, refetch: state.refetch }),
  useUpdateSettingsMutation: () => [state.save, { isLoading: false }],
}));

beforeEach(() => {
  state.save.mockReset();
  state.refetch.mockReset();
  state.query = {};
  vi.stubEnv('VITE_ISOLATED_PREVIEW', 'true');
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe('réglages de livraison manquants', () => {
  it('bloque les valeurs par défaut si la lecture a échoué', async () => {
    state.query = { isLoading: false, isError: true, error: { status: 503 } };
    const actor = userEvent.setup();
    render(<AdminSettings />);
    expect(screen.getByRole('alert').textContent).toMatch(/Aucune valeur par défaut ne sera enregistrée/);
    expect(screen.queryByRole('button', { name: /Sauvegarder|Enregistrer les tarifs/ })).toBeNull();
    await actor.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(state.refetch).toHaveBeenCalledTimes(1);
    expect(state.save).not.toHaveBeenCalled();
    expect(document.querySelector('script[src*="cloudinary"]')).toBeNull();
  });

  it('ne traite pas une erreur 404 générique comme une autorisation de création', () => {
    state.query = { isLoading: false, isError: true, error: { status: 404, data: { code: 'OTHER' } } };
    render(<AdminSettings />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Enregistrer les tarifs' })).toBeNull();
  });

  it('demande uniquement les deux montants standard et accepte la virgule décimale', async () => {
    state.query = { isLoading: false, isError: true, error: { status: 404, data: { code: 'SETTINGS_NOT_CONFIGURED' } } };
    state.save.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    const actor = userEvent.setup();
    render(<AdminSettings />);
    expect(screen.getByRole('heading', { name: 'Paramètres de livraison absents' })).toBeTruthy();
    expect((screen.getByLabelText('Livraison standard (DT)') as HTMLInputElement).value).toBe('');
    await actor.click(screen.getByRole('button', { name: 'Enregistrer les tarifs' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Saisissez les deux montants standard/);
    expect(state.save).not.toHaveBeenCalled();
    await actor.type(screen.getByLabelText('Livraison standard (DT)'), '5,000');
    await actor.type(screen.getByLabelText('Seuil de gratuité standard (DT)'), '25');
    expect(screen.queryByLabelText(/express/i)).toBeNull();
    await actor.click(screen.getByRole('button', { name: 'Enregistrer les tarifs' }));
    await waitFor(() => expect(state.save).toHaveBeenCalledWith({ standardShippingCost: 5, freeShippingThreshold: 25 }));
    expect(screen.getByText(/L’express restera indéterminé et indisponible au paiement/)).toBeTruthy();
  });

  it('ne charge pas le widget de logo tiers même hors aperçu isolé', async () => {
    vi.stubEnv('VITE_ISOLATED_PREVIEW', 'false');
    state.query = { isLoading: false, isError: false, data: {
      siteName: 'Boutique test', siteDescription: 'Test', contactEmail: 'test@example.test', contactPhone: '', address: '',
      emailNotifications: false, orderNotifications: false, stockAlerts: false, newsletterEnabled: false,
      freeShippingThreshold: 25, standardShippingCost: 5, expressShippingCost: null,
      acceptCreditCards: false, acceptPaypal: false, acceptBankTransfer: false,
      metaTitle: '', metaDescription: '', metaKeywords: '', twoFactorAuth: false, sessionTimeout: 30, passwordPolicy: 'medium',
    } };
    render(<AdminSettings />);
    expect(await screen.findByText(/La modification du logo n’est pas disponible/)).toBeTruthy();
    expect(document.querySelector('script[src*="cloudinary"]')).toBeNull();
  });

  it.each([10, null])('ne modifie pas l’express existant %s quand un autre réglage est sauvegardé', async (express) => {
    state.query = { isLoading: false, isError: false, data: {
      siteName: 'Boutique test', siteDescription: 'Test', contactEmail: 'test@example.test', contactPhone: '', address: '',
      emailNotifications: false, orderNotifications: false, stockAlerts: false, newsletterEnabled: false,
      freeShippingThreshold: 25, standardShippingCost: 5, expressShippingCost: express,
      acceptCreditCards: false, acceptPaypal: false, acceptBankTransfer: false,
      metaTitle: '', metaDescription: '', metaKeywords: '', twoFactorAuth: false, sessionTimeout: 30, passwordPolicy: 'medium',
    } };
    state.save.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    const actor = userEvent.setup();
    render(<AdminSettings />);
    expect(await screen.findByText(/La modification du logo n’est pas disponible/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Changer' })).toBeNull();
    expect(screen.getByRole('note').textContent).toMatch(/ne prouvent pas/);
    await actor.click(await screen.findByRole('button', { name: /Livraison/i }));
    expect(screen.getByText(express == null ? 'Non renseigné' : `${express} DT`)).toBeTruthy();
    expect(screen.getByText(/L’express reste indisponible au paiement/)).toBeTruthy();
    expect(screen.queryByRole('spinbutton', { name: /express/i })).toBeNull();
    await actor.click(screen.getByRole('button', { name: /Sauvegarder/i }));
    await waitFor(() => expect(state.save).toHaveBeenCalled());
    expect(state.save.mock.calls[0][0]).not.toHaveProperty('expressShippingCost');
  });
});
