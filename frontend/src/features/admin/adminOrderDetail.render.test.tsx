import React from 'react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

/**
 * P2-6 : la modale de commande doit permettre de préparer un colis.
 *
 * Ce test couvre le seul geste qui n'était pas possible depuis l'écran :
 * copier l'adresse de livraison telle qu'elle doit être écrite sur le colis,
 * dans l'ordre nom → rue → code postal/ville → gouvernorat → pays → téléphone.
 * L'échec de copie est aussi vérifié : il doit être affiché.
 */

vi.mock('../../components/AdminLayout', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import AdminOrders from '../../pages/admin/AdminOrders';

const demoOrder = {
  id: 'ORD12345678',
  status: 'pending',
  total: 45.5,
  isPaid: false,
  createdAt: '2026-12-05T09:00:00.000Z',
  customerName: 'Amina Ben Salah',
  customerPhone: '+216 20 123 456',
  paymentMethod: 'cod',
  shippingAddress: {
    street: '12 rue de la Kasbah',
    city: 'Tunis',
    postalCode: '1000',
    governorate: 'Tunis',
    country: 'Tunisie',
  },
  user: { firstName: 'Amina', lastName: 'Ben Salah', email: 'amina@demo.roothistory.tn' },
  items: [{ name: 'Huile d’olive 500 ml', quantity: 2, price: 12.5 }],
};

const jsonResponse = (body: unknown) => ({ ok: true, status: 200, json: () => Promise.resolve(body) });

const writeText = vi.fn(() => Promise.resolve());

beforeEach(() => {
  writeText.mockReset().mockImplementation(() => Promise.resolve());
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    if (String(url).includes('/history')) return Promise.resolve(jsonResponse({ success: true, data: [] }));
    if (String(url).includes('/api/orders')) {
      return Promise.resolve(jsonResponse({ data: [demoOrder], pagination: { page: 1, pages: 1, total: 1, limit: 20 } }));
    }
    return Promise.resolve(jsonResponse({}));
  }));
  // `navigator.clipboard` n'existe pas dans jsdom : on installe l'API réelle.
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const openDetail = async () => {
  render(
    <MemoryRouter>
      <AdminOrders />
    </MemoryRouter>,
  );
  const table = await screen.findByRole('table', { name: /Commandes/i });
  const openButton = table.querySelector('button[aria-label^="Voir"]') as HTMLElement | null;
  await userEvent.click(openButton || screen.getAllByRole('button', { name: /voir/i })[0]);
  return screen.getByRole('dialog');
};

describe('Commande : préparation du colis', () => {
  it('affiche le destinataire, le téléphone, le paiement et l’adresse', async () => {
    const dialog = await openDetail();
    expect(await screen.findByText('Téléphone du destinataire')).toBeInTheDocument();
    expect(dialog.textContent).toContain('+216 20 123 456');
    expect(dialog.textContent).toContain('À la livraison');
    expect(dialog.textContent).toContain('12 rue de la Kasbah');
  });

  it('copie l’adresse dans l’ordre d’une étiquette et confirme', async () => {
    await openDetail();
    await userEvent.click(await screen.findByRole('button', { name: /Copier l’adresse/ }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText).toHaveBeenCalledWith(
      ['Amina Ben Salah', '12 rue de la Kasbah', '1000 Tunis', 'Tunis', 'Tunisie', '+216 20 123 456'].join('\n'),
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Adresse copiée.');
  });

  it('annonce l’échec plutôt que de faire croire à une copie', async () => {
    writeText.mockImplementationOnce(() => Promise.reject(new Error('refusé')));
    await openDetail();
    await userEvent.click(await screen.findByRole('button', { name: /Copier l’adresse/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Copie impossible');
  });
});
