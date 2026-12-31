import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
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

const exampleSettings = {
  siteName: 'Boutique exemple', siteDescription: 'Exemple', contactEmail: 'exemple@example.test', contactPhone: '', address: '',
  emailNotifications: false, orderNotifications: false, stockAlerts: false, newsletterEnabled: false,
  freeShippingThreshold: 25, standardShippingCost: 5, expressShippingCost: 10,
  acceptCreditCards: false, acceptPaypal: false, acceptBankTransfer: false,
  metaTitle: '', metaDescription: '', metaKeywords: '', twoFactorAuth: false, sessionTimeout: 30, passwordPolicy: 'medium',
};

beforeEach(() => {
  state.save.mockReset();
  state.refetch.mockReset().mockImplementation(() => ({ unwrap: async () => ({
    ...(state.query.data as Record<string, unknown> | undefined),
    ...(state.save.mock.calls[state.save.mock.calls.length - 1]?.[0] as Record<string, unknown> | undefined),
  }) }));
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
    await actor.clear(screen.getByLabelText('Nom du site'));
    await actor.type(screen.getByLabelText('Nom du site'), 'Boutique exemple');
    await actor.click(await screen.findByRole('button', { name: /Livraison/i }));
    expect(screen.getByText(express == null ? 'Non renseigné' : `${express} DT`)).toBeTruthy();
    expect(screen.getByText(/L’express reste indisponible au paiement/)).toBeTruthy();
    expect(screen.queryByRole('spinbutton', { name: /express/i })).toBeNull();
    await actor.click(screen.getByRole('button', { name: /Sauvegarder/i }));
    await waitFor(() => expect(state.save).toHaveBeenCalledWith({ siteName: 'Boutique exemple' }));
    await waitFor(() => expect(state.refetch).toHaveBeenCalled());
    expect(state.save.mock.calls[0][0]).not.toHaveProperty('expressShippingCost');
  });

  it('préserve la saisie pendant une actualisation et n’envoie pas les autres champs', async () => {
    const initial = {
      siteName: 'Boutique exemple', siteDescription: 'Exemple', contactEmail: 'exemple@example.test', contactPhone: '', address: '',
      emailNotifications: false, orderNotifications: false, stockAlerts: false, newsletterEnabled: false,
      freeShippingThreshold: 25, standardShippingCost: 5, expressShippingCost: 10,
      acceptCreditCards: false, acceptPaypal: false, acceptBankTransfer: false,
      metaTitle: '', metaDescription: '', metaKeywords: '', twoFactorAuth: false, sessionTimeout: 30, passwordPolicy: 'medium',
    };
    state.query = { isLoading: false, isError: false, data: initial };
    state.save.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    const actor = userEvent.setup();
    const view = render(<AdminSettings />);
    const name = screen.getByLabelText('Nom du site') as HTMLInputElement;
    await actor.clear(name);
    await actor.type(name, 'Nouveau nom exemple');
    state.query = { isLoading: false, isError: false, data: { ...initial, contactPhone: '20123456' } };
    view.rerender(<AdminSettings />);
    expect(name.value).toBe('Nouveau nom exemple');
    expect((screen.getByLabelText('Téléphone') as HTMLInputElement).value).toBe('20123456');
    await actor.click(screen.getByRole('button', { name: /Sauvegarder/i }));
    await waitFor(() => expect(state.save).toHaveBeenCalledWith({ siteName: 'Nouveau nom exemple' }));
  });

  it('ne déclenche aucune écriture lorsque rien n’a été modifié', async () => {
    state.query = { isLoading: false, isError: false, data: exampleSettings };
    render(<AdminSettings />);
    await userEvent.setup().click(screen.getByRole('button', { name: /Sauvegarder/i }));
    expect(state.save).not.toHaveBeenCalled();
  });

  it('attend la relecture avant une nouvelle sauvegarde et garde la saisie ajoutée entre-temps', async () => {
    state.query = { isLoading: false, isError: false, data: exampleSettings };
    state.save.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    let resolveRead!: (value: typeof exampleSettings) => void;
    const reading = new Promise<typeof exampleSettings>((resolve) => { resolveRead = resolve; });
    state.refetch.mockReturnValue({ unwrap: () => reading });
    const actor = userEvent.setup();
    render(<AdminSettings />);
    await actor.clear(screen.getByLabelText('Nom du site'));
    await actor.type(screen.getByLabelText('Nom du site'), 'Nouveau nom exemple');
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    await waitFor(() => expect(state.refetch).toHaveBeenCalledTimes(1));
    expect((screen.getByRole('button', { name: /Sauvegarde et relecture/ }) as HTMLButtonElement).disabled).toBe(true);
    await actor.type(screen.getByLabelText('Téléphone'), '20123456');
    expect(state.save).toHaveBeenCalledTimes(1);
    const fresh = { ...exampleSettings, siteName: 'Nouveau nom exemple' };
    await act(async () => {
      state.query = { isLoading: false, isError: false, data: fresh };
      resolveRead(fresh);
      await reading;
    });
    await waitFor(() => expect((screen.getByRole('button', { name: 'Sauvegarder' }) as HTMLButtonElement).disabled).toBe(false));
    expect((screen.getByLabelText('Nom du site') as HTMLInputElement).value).toBe('Nouveau nom exemple');
    expect((screen.getByLabelText('Téléphone') as HTMLInputElement).value).toBe('20123456');
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    await waitFor(() => expect(state.save).toHaveBeenLastCalledWith({ contactPhone: '20123456' }));
  });

  it('bloque une nouvelle écriture si la relecture a échoué, puis ne répète pas la sauvegarde confirmée', async () => {
    state.query = { isLoading: false, isError: false, data: exampleSettings };
    state.save.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    state.refetch.mockReturnValueOnce({ unwrap: () => Promise.reject(new Error('réseau')) });
    const actor = userEvent.setup();
    render(<AdminSettings />);
    await actor.clear(screen.getByLabelText('Nom du site'));
    await actor.type(screen.getByLabelText('Nom du site'), 'Nouveau nom exemple');
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Rechargez les réglages/);
    expect((screen.getByRole('button', { name: 'Sauvegarder' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText('Nom du site') as HTMLInputElement).value).toBe('Nouveau nom exemple');
    const fresh = { ...exampleSettings, siteName: 'Nouveau nom exemple' };
    state.refetch.mockImplementationOnce(() => ({ unwrap: async () => {
      state.query = { isLoading: false, isError: false, data: fresh };
      return fresh;
    } }));
    await actor.click(screen.getByRole('button', { name: 'Recharger les réglages' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    expect(state.save).toHaveBeenCalledTimes(1);
  });

  it('conserve le brouillon et exige une relecture si l’enregistrement lui-même est incertain', async () => {
    state.query = { isLoading: false, isError: false, data: exampleSettings };
    state.save.mockReturnValueOnce({ unwrap: () => Promise.reject(new Error('réseau')) });
    const actor = userEvent.setup();
    render(<AdminSettings />);
    await actor.clear(screen.getByLabelText('Nom du site'));
    await actor.type(screen.getByLabelText('Nom du site'), 'Nouveau nom exemple');
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Rechargez les réglages/);
    expect((screen.getByRole('button', { name: 'Sauvegarder' }) as HTMLButtonElement).disabled).toBe(true);
    state.refetch.mockReturnValueOnce({ unwrap: () => Promise.resolve(exampleSettings) });
    await actor.click(screen.getByRole('button', { name: 'Recharger les réglages' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect((screen.getByLabelText('Nom du site') as HTMLInputElement).value).toBe('Nouveau nom exemple');
    expect(state.save).toHaveBeenCalledTimes(1);
  });

  it('ne supprime pas un brouillon dont la valeur relue diffère de la valeur envoyée', async () => {
    state.query = { isLoading: false, isError: false, data: exampleSettings };
    state.save.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    const fresh = { ...exampleSettings, siteName: 'Modification concurrente exemple' };
    state.refetch.mockImplementationOnce(() => ({ unwrap: async () => {
      state.query = { isLoading: false, isError: false, data: fresh };
      return fresh;
    } }));
    const actor = userEvent.setup();
    render(<AdminSettings />);
    await actor.clear(screen.getByLabelText('Nom du site'));
    await actor.type(screen.getByLabelText('Nom du site'), 'Nouveau nom exemple');
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    await waitFor(() => expect((screen.getByRole('button', { name: 'Sauvegarder' }) as HTMLButtonElement).disabled).toBe(false));
    expect((screen.getByLabelText('Nom du site') as HTMLInputElement).value).toBe('Nouveau nom exemple');
    expect(state.save).toHaveBeenCalledTimes(1);
  });
});
