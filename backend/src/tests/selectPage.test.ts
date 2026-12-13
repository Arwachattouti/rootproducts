/**
 * P2-7 : lecture du total par PostgreSQL.
 *
 * `selectPage` s'appuie sur l'en-tête `Content-Range` de PostgREST pour
 * connaître le nombre total de lignes **sans seconde requête ni chargement
 * complet**. Cette couche n'était couverte par aucun test : les autres suites
 * simulent `supabaseRest` lui-même, donc une faute dans la lecture de l'en-tête
 * serait passée inaperçue jusqu'en production.
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

import { selectPage, selectRows } from '../db/supabaseRest';

const ENV = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY };
const saved: Record<string, string | undefined> = {};

interface Captured {
  url: string;
  headers: Record<string, string>;
}

const captured: Captured[] = [];

const respond = (body: unknown, contentRange?: string) =>
  ({
    ok: true,
    status: 200,
    headers: { get: (name: string) => (name.toLowerCase() === 'content-range' ? contentRange ?? null : null) },
    text: () => Promise.resolve(JSON.stringify(body)),
  }) as unknown as Response;

beforeEach(() => {
  saved.url = process.env.SUPABASE_URL;
  saved.key = process.env.SUPABASE_SECRET_KEY;
  process.env.SUPABASE_URL = 'https://exemple.supabase.co';
  process.env.SUPABASE_SECRET_KEY = 'cle-de-service';
  captured.length = 0;

  jest.spyOn(globalThis, 'fetch').mockImplementation((async (input: any, init: any) => {
    captured.push({ url: String(input), headers: (init?.headers || {}) as Record<string, string> });
    return respond(
      [
        { id: 'o1', user_id: 'u1', total: '22.200', created_at: '2026-12-05T10:00:00Z' },
        { id: 'o2', user_id: 'u2', total: '18.800', created_at: '2026-12-04T10:00:00Z' },
      ],
      '0-1/137',
    );
  }) as never);
});

afterEach(() => {
  process.env.SUPABASE_URL = saved.url;
  process.env.SUPABASE_SECRET_KEY = saved.key;
  jest.restoreAllMocks();
});

describe('selectPage', () => {
  it('lit le total dans Content-Range, pas la taille de la page', async () => {
    const { rows, total } = await selectPage('orders', { order: 'created_at.desc', limit: 2, offset: 0 });
    expect(rows).toHaveLength(2);
    expect(total).toBe(137);
  });

  it('traduit les colonnes en camelCase comme les autres requêtes', async () => {
    const { rows } = await selectPage('orders', { limit: 2 });
    expect(rows[0].userId).toBe('u1');
    expect(rows[0]._id).toBe('o1');
  });

  it('demande le comptage exact au serveur', async () => {
    await selectPage('orders', { limit: 20, offset: 40, filters: { status: 'cancelled' } });
    expect(captured).toHaveLength(1);
    expect(captured[0].headers.Prefer).toBe('count=exact');
    const url = new URL(captured[0].url);
    expect(url.searchParams.get('limit')).toBe('20');
    expect(url.searchParams.get('offset')).toBe('40');
    expect(url.searchParams.get('status')).toBe('eq.cancelled');
  });

  it('sérialise un filtre `or` sans clé de colonne', async () => {
    await selectPage('orders', {
      filters: { or: { operator: 'or', value: '(id.ilike.*a*,user_id.in.(u1,u2))' } },
    });
    const url = new URL(captured[0].url);
    expect(url.searchParams.get('or')).toBe('(id.ilike.*a*,user_id.in.(u1,u2))');
    expect(url.searchParams.get('or.eq')).toBeNull();
  });

  it('retombe sur la taille de la page si l’en-tête est absent', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation((async () => respond([{ id: 'o1' }])) as never);
    const { rows, total } = await selectPage('orders', { limit: 20 });
    expect(rows).toHaveLength(1);
    // Honnête : on ne prétend pas connaître un total qu'on n'a pas reçu.
    expect(total).toBe(1);
  });

  it('selectRows reste inchangé et ne renvoie que le tableau', async () => {
    const rows = await selectRows('orders', { limit: 2 });
    expect(Array.isArray(rows)).toBe(true);
    expect(rows).toHaveLength(2);
  });
});
