import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminReturns from './AdminReturns';

vi.mock('../../components/AdminLayout', () => ({ AdminShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('numéros de commande dans les retours', () => {
  it('affiche et recherche le numéro de commande, pas le numéro de facture ni l’UUID', async () => {
    const actor = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: [
      { id: 'return-uuid', orderId: 'order-uuid', orderNumber: 7, reason: 'defective', status: 'requested', refundAmount: 19 },
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    render(<MemoryRouter><AdminReturns /></MemoryRouter>);
    expect((await screen.findAllByText('Commande n°7')).length).toBeGreaterThan(0);
    await actor.type(screen.getByPlaceholderText('Référence de commande, motif…'), 'n°7');
    expect(screen.getAllByText('Commande n°7').length).toBeGreaterThan(0);
    expect(screen.queryByText(/order-uuid/)).toBeNull();
    await actor.click(screen.getAllByRole('button', { name: 'Approuver' })[0]);
    expect(within(screen.getByRole('dialog')).getByText(/Commande n°7 — 19\.000 TND/)).toBeTruthy();
  });
});
