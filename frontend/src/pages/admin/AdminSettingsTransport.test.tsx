import { configureStore } from '@reduxjs/toolkit';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiService } from '../../state/apiService';
import type { Settings } from '../../types';
import AdminSettings from './AdminSettings';

vi.mock('../../components/AdminLayout', () => ({ AdminShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

const nativeRequest = globalThis.Request;
const initial: Settings = {
  siteName: 'Boutique exemple', siteDescription: 'Description exemple', contactEmail: 'exemple@example.test', contactPhone: '', address: '',
  emailNotifications: false, orderNotifications: false, stockAlerts: false, newsletterEnabled: false,
  freeShippingThreshold: 25, standardShippingCost: 5, expressShippingCost: 10,
  acceptCreditCards: false, acceptPaypal: false, acceptBankTransfer: false,
  metaTitle: '', metaDescription: '', metaKeywords: '', twoFactorAuth: false, sessionTimeout: 30, passwordPolicy: 'medium',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
});
let stored: Settings;
let failAfterWrite: boolean;
let failReads: boolean;
let writes: { body: Partial<Settings>; csrf: string | null }[];
let resetStore: (() => void) | undefined;

beforeEach(() => {
  stored = { ...initial };
  writes = [];
  failAfterWrite = false;
  failReads = false;
  vi.stubGlobal('Request', class extends nativeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' && input.startsWith('/') ? `http://localhost${input}` : input, init);
    }
  });
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/csrf-token') return json({ csrfToken: 'exemple-jeton' });
    if (pathname === '/api/settings' && request.method === 'GET') {
      return failReads ? json({ message: 'Indisponible' }, 503) : json(stored);
    }
    if (pathname === '/api/settings' && request.method === 'PUT') {
      const body = await request.clone().json() as Partial<Settings>;
      writes.push({ body, csrf: request.headers.get('x-csrf-token') });
      stored = { ...stored, ...body };
      if (failAfterWrite) failReads = true;
      return json(stored);
    }
    return json({ message: 'Introuvable' }, 404);
  }));
});

afterEach(() => { cleanup(); resetStore?.(); resetStore = undefined; vi.unstubAllGlobals(); });

const show = () => {
  const store = configureStore({
    reducer: { [apiService.reducerPath]: apiService.reducer },
    middleware: (defaults) => defaults().concat(apiService.middleware),
  });
  resetStore = () => { store.dispatch(apiService.util.resetApiState()); };
  return render(<Provider store={store}><AdminSettings /></Provider>);
};

describe('réglages : interface et transport RTK Query', () => {
  it('envoie uniquement la modification avec CSRF et relit les autres valeurs du serveur', async () => {
    show();
    const actor = userEvent.setup();
    const name = await screen.findByLabelText('Nom du site');
    await actor.clear(name);
    await actor.type(name, 'Nouveau nom exemple');
    // Une autre fenêtre a mis à jour ce champ après la première lecture.
    stored = { ...stored, contactPhone: '20123456' };
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    await waitFor(() => expect(writes).toEqual([{ body: { siteName: 'Nouveau nom exemple' }, csrf: 'exemple-jeton' }]));
    await waitFor(() => expect((screen.getByLabelText('Téléphone') as HTMLInputElement).value).toBe('20123456'));
    expect((screen.getByLabelText('Nom du site') as HTMLInputElement).value).toBe('Nouveau nom exemple');
    expect(stored.expressShippingCost).toBe(10);
  });

  it('garde les saisies et interdit une nouvelle écriture après une relecture en erreur', async () => {
    failAfterWrite = true;
    show();
    const actor = userEvent.setup();
    const name = await screen.findByLabelText('Nom du site');
    await actor.clear(name);
    await actor.type(name, 'Nouveau nom exemple');
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    await waitFor(() => expect(writes).toHaveLength(1));
    const retry = await screen.findByRole('button', { name: /Réessayer|Recharger les réglages/ });
    expect(screen.queryByRole('button', { name: 'Sauvegarder' })?.hasAttribute('disabled') ?? true).toBe(true);
    expect(writes).toHaveLength(1);
    failReads = false;
    await actor.click(retry);
    await waitFor(() => expect((screen.getByLabelText('Nom du site') as HTMLInputElement).value).toBe('Nouveau nom exemple'));
    await waitFor(() => expect((screen.getByRole('button', { name: 'Sauvegarder' }) as HTMLButtonElement).disabled).toBe(false));
    await actor.click(screen.getByRole('button', { name: 'Sauvegarder' }));
    expect(writes).toHaveLength(1);
  });
});
