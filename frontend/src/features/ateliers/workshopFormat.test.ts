import { describe, expect, it } from 'vitest';
import {
  canBook,
  formatDuration,
  formatWorkshopDate,
  formatWorkshopDay,
  formatWorkshopPrice,
  isFull,
  isPast,
  seatsLeft,
  sortWorkshops,
} from './workshopFormat';

/**
 * Règles d'affichage des ateliers datés. Ces fonctions décident ce que le
 * public peut réserver : elles sont testées sans réseau ni base.
 */

const at = (iso: string) => new Date(iso).getTime();

describe('ateliers : places', () => {
  it('privilégie seatsLeft quand l’API le fournit', () => {
    expect(seatsLeft({ capacity: 10, seatsLeft: 4, seatsTaken: 1 })).toBe(4);
  });

  it('calcule à partir de la capacité et des places prises', () => {
    expect(seatsLeft({ capacity: 10, seatsTaken: 7 })).toBe(3);
  });

  it('ne descend jamais sous zéro ni au-dessus de la capacité', () => {
    expect(seatsLeft({ capacity: 5, seatsTaken: 9 })).toBe(0);
    expect(seatsLeft({ capacity: 5, seatsLeft: 42 })).toBe(5);
  });

  it('détecte un atelier complet', () => {
    expect(isFull({ capacity: 4, seatsTaken: 4 })).toBe(true);
    expect(isFull({ capacity: 4, seatsTaken: 3 })).toBe(false);
  });
});

describe('ateliers : réservation possible', () => {
  const now = at('2026-12-01T09:00:00.000Z');

  it('autorise un atelier publié, à venir, avec des places', () => {
    expect(canBook({ status: 'published', startsAt: '2026-12-12T09:00:00.000Z', capacity: 10, seatsTaken: 2 }, now)).toBe(true);
  });

  it('refuse un brouillon, un atelier complet ou passé', () => {
    expect(canBook({ status: 'draft', startsAt: '2026-12-12T09:00:00.000Z', capacity: 10 }, now)).toBe(false);
    expect(canBook({ status: 'published', startsAt: '2026-12-12T09:00:00.000Z', capacity: 4, seatsTaken: 4 }, now)).toBe(false);
    expect(canBook({ status: 'published', startsAt: '2026-11-01T09:00:00.000Z', capacity: 10 }, now)).toBe(false);
  });

  it('refuse un atelier annulé', () => {
    expect(canBook({ status: 'cancelled', startsAt: '2026-12-12T09:00:00.000Z', capacity: 10 }, now)).toBe(false);
  });
});

describe('ateliers : dates', () => {
  it('affiche une date lisible en français', () => {
    const label = formatWorkshopDate('2026-12-12T08:30:00.000Z');
    expect(label).toBeTruthy();
    expect(label).toContain('à');
    expect(label).toMatch(/2026/);
  });

  it('renvoie null pour une date absente ou invalide', () => {
    expect(formatWorkshopDate(null)).toBeNull();
    expect(formatWorkshopDate('pas une date')).toBeNull();
    expect(formatWorkshopDay(undefined)).toBeNull();
  });

  it('compare correctement passé et futur', () => {
    const now = at('2026-12-01T09:00:00.000Z');
    expect(isPast('2026-11-30T09:00:00.000Z', now)).toBe(true);
    expect(isPast('2026-12-02T09:00:00.000Z', now)).toBe(false);
    expect(isPast(null, now)).toBe(false);
  });

  it('trie les ateliers à venir du plus proche au plus lointain, les passés à la fin', () => {
    const now = at('2026-12-01T09:00:00.000Z');
    const sorted = sortWorkshops(
      [
        { startsAt: '2027-02-01T09:00:00.000Z' },
        { startsAt: '2026-11-01T09:00:00.000Z' },
        { startsAt: '2026-12-20T09:00:00.000Z' },
      ],
      now,
    );
    expect(sorted.map((workshop) => workshop.startsAt)).toEqual([
      '2026-12-20T09:00:00.000Z',
      '2027-02-01T09:00:00.000Z',
      '2026-11-01T09:00:00.000Z',
    ]);
  });
});

describe('ateliers : prix et durée', () => {
  it('n’invente jamais de prix : 0 ou vide = Gratuit', () => {
    expect(formatWorkshopPrice(0)).toBe('Gratuit');
    expect(formatWorkshopPrice(null)).toBe('Gratuit');
    expect(formatWorkshopPrice(undefined)).toBe('Gratuit');
  });

  it('formate un prix en dinars', () => {
    expect(formatWorkshopPrice(35)).toBe('35 TND');
    expect(formatWorkshopPrice(12.5)).toContain('12,5');
  });

  it('formate une durée lisible', () => {
    expect(formatDuration(90)).toBe('1 h 30');
    expect(formatDuration(120)).toBe('2 h');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(0)).toBeNull();
  });
});
