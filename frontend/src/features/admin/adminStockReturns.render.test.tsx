import React from 'react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

/**
 * P2-4 (suite) : tri et export sur Stock et Retours.
 *
 * Ces deux écrans lisent leurs données avec `fetch` direct (pas RTK Query) :
 * on simule la couche réseau et le téléchargement, puis on vérifie ce que
 * l'admin voit réellement — l'ordre des lignes et le contenu du CSV.
 */

vi.mock('../../components/AdminLayout', () => ({
  AdminShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

/** Capture le texte CSV au lieu de déclencher un vrai téléchargement. */
const downloaded: string[] = [];

import AdminInventory from '../../pages/admin/AdminInventory';
import AdminReturns from '../../pages/admin/AdminReturns';

const stockAlerts = [
  { id: 'a1', product: 'Huile d’olive 500 ml', currentStock: 2, alertThreshold: 10, severity: 'high', alertType: 'low_stock' },
  { id: 'a2', product: 'Dattes Deglet Nour', currentStock: 0, alertThreshold: 5, severity: 'high', alertType: 'out_of_stock' },
  { id: 'a3', product: 'Miel de romarin', currentStock: 4, alertThreshold: 6, severity: 'medium', alertType: 'low_stock' },
];

const demoReturns = [
  {
    id: 'r1',
    orderNumber: 'CMD-0003',
    reason: 'defective',
    status: 'requested',
    refundAmount: 12.5,
    createdAt: '2026-12-04T10:00:00.000Z',
  },
  {
    id: 'r2',
    orderNumber: 'CMD-0001',
    reason: 'wrong_item',
    status: 'approved',
    refundAmount: 30,
    createdAt: '2026-12-02T10:00:00.000Z',
  },
];

const jsonResponse = (body: unknown) => ({
  ok: true,
  status: 200,
  json: () => Promise.resolve(body),
});

beforeEach(() => {
  downloaded.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      // L'endpoint répond `{ alerts: [...] }`, pas un tableau nu.
      if (String(url).includes('/api/orders/admin/inventory/alerts')) {
        return Promise.resolve(jsonResponse({ alerts: stockAlerts }));
      }
      if (String(url).includes('/api/returns')) return Promise.resolve(jsonResponse(demoReturns));
      return Promise.resolve(jsonResponse({}));
    }),
  );
  // `downloadCsv` construit un Blob et clique sur un lien : on note le contenu.
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
    void Promise.resolve((blob as Blob).text()).then((text) => downloaded.push(text));
    return 'blob:test';
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const renderPage = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

/** Première cellule de chaque ligne de données (le libellé qui identifie la ligne). */
const rowTexts = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.querySelector('td p')?.textContent?.trim() || '');

describe('Stock : tri et export', () => {
  it('trie par stock croissant puis décroissant', async () => {
    renderPage(<AdminInventory />);
    const table = await screen.findByRole('table', { name: 'Alertes de stock' });

    // À l'origine : ordre de l'API (2, 0, 4).
    expect(rowTexts(table)).toEqual(['Huile d’olive 500 ml', 'Dattes Deglet Nour', 'Miel de romarin']);

    await userEvent.click(within(table).getByRole('button', { name: /Stock/ }));
    expect(rowTexts(table)).toEqual(['Dattes Deglet Nour', 'Huile d’olive 500 ml', 'Miel de romarin']);

    await userEvent.click(within(table).getByRole('button', { name: /Stock/ }));
    expect(rowTexts(table)).toEqual(['Miel de romarin', 'Huile d’olive 500 ml', 'Dattes Deglet Nour']);
  });

  it('exporte exactement les lignes affichées, tri compris', async () => {
    renderPage(<AdminInventory />);
    const table = await screen.findByRole('table', { name: 'Alertes de stock' });
    await userEvent.click(within(table).getByRole('button', { name: /Stock/ }));

    await userEvent.click(screen.getByRole('button', { name: 'Exporter en CSV' }));

    await waitFor(() => expect(downloaded).toHaveLength(1));
    // Chaque cellule est entre guillemets (échappement partagé, lot 9).
    const lines = downloaded[0].replace(/^\uFEFF/, '').split('\r\n');
    expect(lines[0]).toBe('"Produit","État","Stock actuel","Seuil","Gravité"');
    expect(lines[1]).toBe('"Dattes Deglet Nour","Rupture","0","5","Critique"');
    expect(lines[3]).toBe('"Miel de romarin","Stock faible","4","6","Moyenne"');
  });
});

describe('Retours : tri et export', () => {
  it('trie les remboursements par montant décroissant', async () => {
    renderPage(<AdminReturns />);
    const table = await screen.findByRole('table', { name: 'Demandes de retour' });

    expect(rowTexts(table)).toEqual(['CMD-0003', 'CMD-0001']);

    await userEvent.click(within(table).getByRole('button', { name: /Remboursement/ }));
    // Ascendant : 12,5 puis 30.
    expect(rowTexts(table)).toEqual(['CMD-0003', 'CMD-0001']);

    await userEvent.click(within(table).getByRole('button', { name: /Remboursement/ }));
    expect(rowTexts(table)).toEqual(['CMD-0001', 'CMD-0003']);
  });

  it('trie le statut sur le libellé affiché, pas sur l’identifiant technique', async () => {
    renderPage(<AdminReturns />);
    const table = await screen.findByRole('table', { name: 'Demandes de retour' });

    // « Approuvé » (approved) doit passer avant « Demandé » (requested) :
    // un tri brut sur la valeur API donnerait l'ordre inverse.
    await userEvent.click(within(table).getByRole('button', { name: /Statut/ }));
    expect(rowTexts(table)).toEqual(['CMD-0001', 'CMD-0003']);
  });

  it('exporte les retours avec des libellés lisibles', async () => {
    renderPage(<AdminReturns />);
    await screen.findByRole('table', { name: 'Demandes de retour' });

    await userEvent.click(screen.getByRole('button', { name: 'Exporter en CSV' }));

    await waitFor(() => expect(downloaded).toHaveLength(1));
    const lines = downloaded[0].replace(/^\uFEFF/, '').split('\r\n');
    expect(lines[0]).toBe('"Commande","Déposé le","Motif","Notes","Statut","Remboursement (TND)"');
    expect(lines[1]).toContain('CMD-0003');
    expect(lines[1]).toContain('Produit défectueux');
    expect(lines[1]).toContain('12.500');
  });
});
