/**
 * P1-12 : la newsletter annonçait « désinscription possible à tout moment »
 * alors qu'aucune route ne le permettait. Ces tests figent le comportement
 * réel : inscription, réinscription, désinscription idempotente, et surtout
 * l'absence d'adresse e-mail dans le lien de désinscription.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

type Row = Record<string, any>;
let rows: Record<string, Row[]> = {};
let updated: { table: string; values: Row }[] = [];

jest.mock('../db/supabaseRest', () => ({
  selectOne: jest.fn(async (table: string, filter: Row) => {
    const found = (rows[table] ?? []).find((row) =>
      Object.entries(filter).every(([key, value]) => row[key] === value),
    );
    return found ?? null;
  }),
  selectRows: jest.fn(async (table: string) => rows[table] ?? []),
  insertRow: jest.fn(async (table: string, values: Row) => {
    const row = { id: `${table}-1`, unsubscribeToken: 'jeton-opaque-1234567890', ...values };
    rows[table] = [...(rows[table] ?? []), row];
    return row;
  }),
  updateRows: jest.fn(async (table: string, filter: Row, values: Row) => {
    updated.push({ table, values });
    const target = (rows[table] ?? []).find((row) =>
      Object.entries(filter).every(([key, value]) => row[key] === value),
    );
    if (!target) return [];
    Object.assign(target, values);
    return [target];
  }),
}));

import { newsletterService } from '../services/NewsletterService';

beforeEach(() => {
  rows = { newsletter_subscribers: [] };
  updated = [];
});

describe('inscription', () => {
  it('enregistre une adresse valide et renvoie un jeton de désinscription', async () => {
    const result = await newsletterService.subscribe(' Ahmed@Example.TN ');
    expect(result.alreadySubscribed).toBe(false);
    expect(rows.newsletter_subscribers[0].email).toBe('ahmed@example.tn');
    expect(result.unsubscribeToken).toBeTruthy();
  });

  it('ne crée pas de doublon pour une adresse déjà inscrite', async () => {
    rows.newsletter_subscribers = [
      { id: 'sub-1', email: 'ahmed@example.tn', unsubscribeToken: 'abc123456789012345' },
    ];
    const result = await newsletterService.subscribe('ahmed@example.tn');
    expect(result.alreadySubscribed).toBe(true);
    expect(rows.newsletter_subscribers).toHaveLength(1);
  });

  it('réactive une adresse désinscrite au lieu de la dupliquer', async () => {
    rows.newsletter_subscribers = [
      {
        id: 'sub-1',
        email: 'ahmed@example.tn',
        unsubscribeToken: 'abc123456789012345',
        unsubscribedAt: '2026-11-01T10:00:00.000Z',
      },
    ];
    const result = await newsletterService.subscribe('ahmed@example.tn');
    expect(result.alreadySubscribed).toBe(false);
    expect(rows.newsletter_subscribers).toHaveLength(1);
    expect(rows.newsletter_subscribers[0].unsubscribedAt).toBeNull();
  });

  it('refuse une adresse manifestement invalide', async () => {
    await expect(newsletterService.subscribe('pas-un-email')).rejects.toMatchObject({
      code: 'INVALID_EMAIL',
    });
    await expect(newsletterService.subscribe(42)).rejects.toMatchObject({ code: 'INVALID_EMAIL' });
  });
});

describe('désinscription', () => {
  it('désinscrit par jeton et conserve la trace', async () => {
    rows.newsletter_subscribers = [
      { id: 'sub-1', email: 'ahmed@example.tn', unsubscribeToken: 'jeton-abcdef1234567890' },
    ];
    const result = await newsletterService.unsubscribe('jeton-abcdef1234567890');
    expect(result.email).toBe('ahmed@example.tn');
    expect(rows.newsletter_subscribers[0].unsubscribedAt).toBeTruthy();
  });

  it('reste sans effet (et sans erreur) sur un lien déjà utilisé', async () => {
    rows.newsletter_subscribers = [
      {
        id: 'sub-1',
        email: 'ahmed@example.tn',
        unsubscribeToken: 'jeton-abcdef1234567890',
        unsubscribedAt: '2026-11-01T10:00:00.000Z',
      },
    ];
    const result = await newsletterService.unsubscribe('jeton-abcdef1234567890');
    expect(result.message).toMatch(/déjà désinscrite/i);
    expect(updated).toHaveLength(0);
  });

  it('refuse un jeton inconnu ou trop court', async () => {
    await expect(newsletterService.unsubscribe('court')).rejects.toMatchObject({
      code: 'INVALID_UNSUBSCRIBE_TOKEN',
    });
    await expect(newsletterService.unsubscribe('jeton-inconnu-1234567890abcdef')).rejects.toMatchObject({
      code: 'UNSUBSCRIBE_TOKEN_NOT_FOUND',
    });
  });

  it('le lien ne contient jamais l’adresse e-mail', async () => {
    rows.newsletter_subscribers = [
      { id: 'sub-1', email: 'ahmed@example.tn', unsubscribeToken: 'jeton-abcdef1234567890' },
    ];
    const token = await newsletterService.tokenFor('ahmed@example.tn');
    expect(token).toBe('jeton-abcdef1234567890');
    expect(token).not.toContain('@');
    expect(token).not.toContain('ahmed');
  });
});
