import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminStats } from '../../types';
import UnifiedDashboard from './UnifiedDashboard';

const state = vi.hoisted(() => ({ stats: {} as Record<string, unknown>, save: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock('../../state/apiService', () => ({
  useGetAdminStatsQuery: () => ({ data: state.stats, isLoading: false, isError: false, refetch: vi.fn() }),
  useUpsertMarketingDataMutation: () => [state.save, { isLoading: false }],
}));
vi.mock('react-hot-toast', () => ({ default: { success: state.success, error: state.error } }));
vi.mock('recharts', () => ({
  AreaChart: () => null, Area: () => null, XAxis: () => null, YAxis: () => null,
  CartesianGrid: () => null, Tooltip: () => null, ResponsiveContainer: () => null,
}));

const baseStats: Partial<AdminStats> = {
  revenueToday: 0, visitorsToday: 0, revenueWeek: 0, totalOrdersToday: 0,
  avgOrderValue: 0, conversionRate: 0, newCustomers: 0, ltv: 0,
  salesHistory: [], totalRevenue: 0, marketing: null, alerts: { badRoas: false },
};
const page = () => {
  const store = configureStore({ reducer: { user: (current = { isAuthenticated: true, user: { role: 'admin' } }) => current } });
  return render(<Provider store={store}><UnifiedDashboard /></Provider>);
};

beforeEach(() => {
  state.stats = { ...baseStats };
  state.save.mockReset(); state.success.mockReset(); state.error.mockReset();
  state.save.mockImplementation(() => ({ unwrap: async () => ({}) }));
});
afterEach(cleanup);

describe('tableau de bord : données non mesurées', () => {
  it('ne présente pas les données absentes comme des ventes ou des abandons nuls', async () => {
    page();
    expect(screen.getByText('Répartition par catégorie non disponible.')).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Mouvement Clients' }));
    expect(screen.getByText('Données de paniers abandonnés non disponibles.')).toBeTruthy();
    expect(screen.getByText('Données de navigation non disponibles.')).toBeTruthy();
    expect(screen.queryByText(/Zéro panier abandonné/)).toBeNull();
  });

  it('laisse la nouvelle saisie vide et n’écrase rien avec des champs absents', async () => {
    state.stats = { ...baseStats, marketing: { metricDate: '2026-12-30', spend: 10, impressions: 200, clicks: 12, orders: 2, revenue: 35, roas: 3.5, cpm: 50, ctr: 6, cpc: 0.833, cpa: 5, cr: 16.67 } };
    page();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Meta Ads Pro' }));
    expect(screen.getByText(/Dernière saisie : 2026-12-30/)).toBeTruthy();
    expect((screen.getByLabelText('Dépenses (DT)') as HTMLInputElement).value).toBe('');
    expect(screen.getByText('ROAS : 3.50')).toBeTruthy();
    expect(screen.getByText('Aucun seuil configuré')).toBeTruthy();
    expect(screen.queryByText(/Valeurs Cibles Tunisie/i)).toBeNull();
    fireEvent.submit(screen.getByRole('button', { name: 'ENREGISTRER' }).closest('form')!);
    expect(state.save).not.toHaveBeenCalled();
    expect(state.error).toHaveBeenCalled();
  });

  it('envoie uniquement une saisie complète valide et refuse les clics supérieurs aux impressions', async () => {
    page();
    const actor = userEvent.setup();
    await actor.click(screen.getByRole('button', { name: 'Meta Ads Pro' }));
    for (const [label, value] of [['Dépenses (DT)', '10'], ['Impressions', '100'], ['Clics', '20'], ['Commandes', '2'], ['Revenu (DT)', '30']]) {
      await actor.type(screen.getByLabelText(label), value);
    }
    await actor.click(screen.getByRole('button', { name: 'ENREGISTRER' }));
    expect(state.save).toHaveBeenCalledWith({ spend: 10, impressions: 100, clicks: 20, orders: 2, revenue: 30 });
    expect(state.success).toHaveBeenCalled();
    state.save.mockClear();
    const clicks = screen.getByLabelText('Clics');
    await actor.clear(clicks); await actor.type(clicks, '101');
    await actor.click(screen.getByRole('button', { name: 'ENREGISTRER' }));
    expect(state.save).not.toHaveBeenCalled();
    expect(state.error).toHaveBeenCalledWith('Les impressions ne peuvent pas être inférieures aux clics.');
  });
});
