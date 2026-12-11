import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import Producteurs from './Producteurs';
import Ateliers from './Ateliers';
import type { Producer, Workshop } from '../../types';

/**
 * Rendu des rubriques publiques **avec des données**, sans réseau :
 * les hooks RTK Query sont simulés pour vérifier ce que le visiteur voit
 * réellement (recherche, filtre, places restantes, ateliers passés).
 */

const producer = {
  id: 'producer-1',
  slug: 'ferme-des-oliviers',
  name: 'Ferme des Oliviers',
  locality: 'Sidi Bou Ali, Sousse',
  specialty: 'Huile d’olive',
  history: 'Une exploitation familiale qui presse ses olives à froid.',
  season: 'Novembre — janvier',
  photoUrl: null,
  photoAlt: null,
  contactEmail: null,
  contactPublic: false,
  status: 'published' as const,
  displayOrder: 1,
  productIds: [],
};

const otherProducer = {
  ...producer,
  id: 'producer-2',
  slug: 'ruche-du-nord',
  name: 'La Ruche du Nord',
  locality: 'Nefza, Béja',
  specialty: 'Apiculture',
  season: 'Printemps',
};

const future = new Date(Date.now() + 12 * 86400000).toISOString();
const past = new Date(Date.now() - 20 * 86400000).toISOString();

const workshop = {
  id: 'workshop-1',
  slug: 'tailler-l-olivier',
  title: 'Tailler l’olivier en hiver',
  summary: 'Une matinée aux côtés du producteur.',
  description: null,
  photoUrl: null,
  photoAlt: null,
  location: 'Oliviers de Sidi Bou Ali',
  durationMinutes: 120,
  price: 35,
  startsAt: future,
  capacity: 6,
  producerId: null,
  producer: null,
  status: 'published' as const,
  seatsTaken: 2,
  seatsLeft: 4,
};

const pastWorkshop = {
  ...workshop,
  id: 'workshop-2',
  slug: 'recolte-passee',
  title: 'Récolte des olives (édition passée)',
  startsAt: past,
  seatsTaken: 0,
  seatsLeft: 6,
};

const mocks = vi.hoisted(() => ({
  producers: { data: [] as Producer[], isLoading: false, isError: false, refetch: vi.fn() },
  workshops: { data: [] as Workshop[], isLoading: false, isError: false, refetch: vi.fn() },
}));

vi.mock('../../state/apiService', () => ({
  useGetProducersQuery: () => mocks.producers,
  useGetWorkshopsQuery: () => mocks.workshops,
}));

const renderPage = (ui: React.ReactElement, path: string) =>
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </HelmetProvider>,
  );

afterEach(() => cleanup());

describe('/producteurs — annuaire avec données', () => {
  it('affiche les producteurs publiés et leurs informations', () => {
    mocks.producers = { data: [producer, otherProducer], isLoading: false, isError: false, refetch: vi.fn() };
    renderPage(<Producteurs />, '/producteurs');

    expect(screen.getByRole('heading', { name: 'Ferme des Oliviers' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'La Ruche du Nord' })).toBeTruthy();
    expect(screen.getByText(/Sidi Bou Ali, Sousse/)).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('2 producteurs sur 2');
  });

  it('filtre par savoir-faire', async () => {
    mocks.producers = { data: [producer, otherProducer], isLoading: false, isError: false, refetch: vi.fn() };
    const { default: userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();
    renderPage(<Producteurs />, '/producteurs');

    await user.click(screen.getByRole('button', { name: 'Apiculture' }));

    expect(screen.queryByRole('heading', { name: 'Ferme des Oliviers' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'La Ruche du Nord' })).toBeTruthy();
  });

  it('affiche l’état de préparation quand l’annuaire est vide', () => {
    mocks.producers = { data: [], isLoading: false, isError: false, refetch: vi.fn() };
    renderPage(<Producteurs />, '/producteurs');
    expect(screen.getByText(/Les premiers portraits sont en préparation/)).toBeTruthy();
  });

  it('propose de réessayer en cas d’erreur réseau', () => {
    mocks.producers = { data: [], isLoading: false, isError: true, refetch: vi.fn() };
    renderPage(<Producteurs />, '/producteurs');
    expect(screen.getByRole('heading', { name: /indisponible/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy();
  });
});

describe('/ateliers — calendrier avec données', () => {
  it('affiche les places restantes et le prix', () => {
    mocks.workshops = { data: [workshop], isLoading: false, isError: false, refetch: vi.fn() };
    renderPage(<Ateliers />, '/ateliers');

    expect(screen.getByRole('heading', { name: 'Tailler l’olivier en hiver' })).toBeTruthy();
    expect(screen.getByText(/4 places restantes/)).toBeTruthy();
    expect(screen.getByText('35 TND')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('1 atelier à venir');
  });

  it('masque les ateliers passés par défaut puis les montre sur demande', async () => {
    mocks.workshops = {
      data: [workshop, pastWorkshop],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
    const { default: userEvent } = await import('@testing-library/user-event');
    const user = userEvent.setup();
    renderPage(<Ateliers />, '/ateliers');

    expect(screen.queryByRole('heading', { name: /Récolte des olives/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Afficher les ateliers passés/ }));
    expect(screen.getByRole('heading', { name: /Récolte des olives/ })).toBeTruthy();
  });

  it('signale un atelier complet', () => {
    mocks.workshops = {
      data: [{ ...workshop, seatsTaken: 6, seatsLeft: 0 }],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
    renderPage(<Ateliers />, '/ateliers');
    // P1-10 : l'état apparaît maintenant deux fois — en badge sur la carte et
    // dans la ligne « places ». Les deux doivent être présents.
    expect(screen.getAllByText('Complet')).toHaveLength(2);
  });

  it('affiche l’état « calendrier se prépare » sans atelier', () => {
    mocks.workshops = { data: [], isLoading: false, isError: false, refetch: vi.fn() };
    renderPage(<Ateliers />, '/ateliers');
    expect(screen.getByText(/Le calendrier se prépare/)).toBeTruthy();
    expect(screen.queryByText('35 TND')).toBeNull();
  });
});
