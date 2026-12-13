import React from 'react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

/**
 * P2-8 : l'onglet Notifications doit décrire l'état réel des canaux.
 *
 * L'écran affichait trois interrupteurs sans effet (aucun service ne lisait
 * `emailNotifications`, `orderNotifications`, `stockAlerts`). Ce test vérifie
 * qu'il montre désormais ce que le serveur constate, et qu'il n'affiche plus
 * ces interrupteurs.
 */

vi.mock('../../components/AdminLayout', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// Objet STABLE : `AdminSettings` recopie `data` dans son état à chaque
// changement d'identité. Un objet recréé à chaque rendu provoquerait une boucle
// de rendu infinie — bug de test, pas de l'écran.
const serverSettings = {
  siteName: 'ROOT history',
  siteDescription: '',
  contactEmail: 'contact@roothistory.tn',
  contactPhone: '+216 00 000 000',
  address: '',
  newsletterEnabled: true,
  freeShippingThreshold: 25,
  standardShippingCost: 5,
  expressShippingCost: 10,
  metaTitle: '',
  metaDescription: '',
  metaKeywords: '',
  twoFactorAuth: false,
  sessionTimeout: 30,
  passwordPolicy: 'medium',
};

vi.mock('../../state/apiService', () => ({
  useGetSettingsQuery: () => ({ data: serverSettings, isLoading: false }),
  useUpdateSettingsMutation: () => [vi.fn(), { isLoading: false }],
}));

import AdminSettings from '../../pages/admin/AdminSettings';

const statusBody = {
  email: {
    configured: false,
    missing: ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'],
    behaviour: 'Aucun e-mail n’est envoyé : les envois sont journalisés puis abandonnés.',
  },
  sms: {
    configured: false,
    missing: ['TWILIO_ACCOUNT_SID'],
    behaviour: 'Aucun SMS n’est envoyé : les envois sont seulement journalisés.',
  },
  togglesEffective: false,
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve(statusBody),
  })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const openNotifications = async () => {
  render(
    <MemoryRouter>
      <AdminSettings />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByRole('button', { name: /Notifications/ }));
};

describe('Réglages — onglet Notifications', () => {
  it('n’affiche plus d’interrupteur sans effet', async () => {
    await openNotifications();
    await screen.findByText('E-mail transactionnel');

    expect(screen.queryByText('Notifications par email')).toBeNull();
    expect(screen.queryByText('Notifications de commandes')).toBeNull();
    expect(screen.queryByText('Alertes de stock')).toBeNull();
  });

  it('affiche l’état réel de chaque canal et les variables manquantes', async () => {
    await openNotifications();

    expect(await screen.findByText('E-mail transactionnel')).toBeInTheDocument();
    expect(screen.getByText('SMS')).toBeInTheDocument();
    expect(screen.getAllByText('Non configuré')).toHaveLength(2);
    expect(screen.getByText(/SMTP_HOST, SMTP_USER, SMTP_PASS/)).toBeInTheDocument();
    expect(screen.getByText(/Aucun SMS n’est envoyé/)).toBeInTheDocument();
  });

  it('garde la newsletter, qui a un effet réel', async () => {
    await openNotifications();
    expect(await screen.findByText('Newsletter')).toBeInTheDocument();
  });

  it('annonce une panne de lecture au lieu de faire semblant', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve({}) })));
    await openNotifications();

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('indisponible'));
  });
});
