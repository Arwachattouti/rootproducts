import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminOrders from './AdminOrders';

vi.mock('../../components/AdminLayout', () => ({ AdminShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.clear(); });

describe('commandes dans le back-office', () => {
  it('isole les démonstrations et empêche leurs actions d’expédition', async () => {
    const actor = userEvent.setup();
    const requests: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      requests.push(url);
      const demo = url.includes('kind=demo');
      return json({ data: demo ? [{ id: 'demo-1', isDemo: true, status: 'confirmed', total: 100, notes: '[DÉMO] Ne pas expédier.', items: [] }] : [], pagination: { page: 1, pages: 1, total: demo ? 1 : 0 } });
    }));
    render(<MemoryRouter><AdminOrders /></MemoryRouter>);
    expect(await screen.findByText('Aucune commande réelle pour le moment')).toBeTruthy();
    await actor.selectOptions(screen.getByLabelText('Type de commandes'), 'demo');
    expect((await screen.findAllByText('DÉMO — NE PAS EXPÉDIER')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Expédiée' })).toBeNull();
    await actor.click(screen.getAllByRole('button', { name: 'Voir le détail' })[0]);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Commande de démonstration — ne pas expédier/i)).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: /Marquer expédiée/i })).toBeNull();
    expect(requests.some((url) => url.includes('kind=demo'))).toBe(true);
  });

  it('affiche le même numéro dans la liste et le détail tout en gardant l’UUID pour les actions', async () => {
    const actor = userEvent.setup();
    const technicalId = '451e3635-test-uuid';
    vi.stubGlobal('fetch', vi.fn(async () => json({ data: [{ id: technicalId, orderNumber: 1, isDemo: false, status: 'pending', total: 19, items: [] }], pagination: { page: 1, pages: 1, total: 1 } })));
    render(<MemoryRouter><AdminOrders /></MemoryRouter>);
    expect((await screen.findAllByText('Commande n°1')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/451e3635/)).toBeNull();
    await actor.click(screen.getAllByRole('button', { name: 'Voir le détail' })[0]);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Commande n°1')).toBeTruthy();
    expect(within(dialog).getByRole('link', { name: /Page client/i }).getAttribute('href')).toBe(`/commande/${technicalId}`);
  });

  it('signale la suspension et ne propose un lien que pour une ancienne facture enregistrée', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({
      data: [
        { id: 'new-1', isDemo: false, status: 'pending', total: 19, items: [] },
        { id: 'old-1', isDemo: false, status: 'delivered', total: 30, invoiceNumber: 'INV-OLD', items: [] },
      ],
      pagination: { page: 1, pages: 1, total: 2 },
    })));
    render(<MemoryRouter><AdminOrders /></MemoryRouter>);
    expect(screen.getByText('Émission de nouvelles factures suspendue')).toBeTruthy();
    const links = await screen.findAllByRole('link', { name: /Facture existante/i });
    expect(links.every((link) => link.getAttribute('href') === '/api/orders/old-1/invoice')).toBe(true);
    expect(screen.queryByRole('link', { name: /^Facture$/i })).toBeNull();
  });

  it('inclut un jeton CSRF pour changer le statut d’une vraie commande', async () => {
    const actor = userEvent.setup();
    let write: RequestInit | undefined;
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/csrf-token') return json({ csrfToken: 'jeton-test' });
      if (init?.method === 'PUT') { write = init; return json({ success: true }); }
      return json({ data: [{ id: 'real-1', isDemo: false, status: 'pending', total: 19, items: [] }], pagination: { page: 1, pages: 1, total: 1 } });
    }));
    render(<MemoryRouter><AdminOrders /></MemoryRouter>);
    await actor.click((await screen.findAllByRole('button', { name: 'Confirmée' }))[0]);
    await waitFor(() => expect(write?.method).toBe('PUT'));
    expect((write?.headers as Record<string, string>)['x-csrf-token']).toBe('jeton-test');
  });
});
