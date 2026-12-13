import { describe, it, expect } from 'vitest';
import {
  compareValues,
  csvFileName,
  escapeCsvCell,
  nextSort,
  sortRows,
  toCsv,
} from './tableTools';

describe('compareValues', () => {
  it('compare les nombres numériquement, pas alphabétiquement', () => {
    expect(compareValues(9, 10)).toBeLessThan(0);
    expect(compareValues(10, 9)).toBeGreaterThan(0);
  });

  it('compare les dates chronologiquement', () => {
    expect(compareValues('2026-01-02', '2026-01-10')).toBeLessThan(0);
  });

  it('ignore accents et casse sur le texte', () => {
    expect(compareValues('épices', 'Epices')).toBe(0);
    expect(compareValues('beja', 'Béja')).toBe(0);
  });

  it('relègue les valeurs vides en fin de liste', () => {
    expect(compareValues(null, 'a')).toBeGreaterThan(0);
    expect(compareValues('a', undefined)).toBeLessThan(0);
    expect(compareValues('', '')).toBe(0);
  });
});

describe('sortRows', () => {
  const rows = [
    { name: 'Dattes', total: 30, city: 'Tozeur', createdAt: '2026-01-03' },
    { name: 'épices', total: null, city: 'Béja', createdAt: '2026-01-01' },
    { name: 'Banadej', total: 12, city: '', createdAt: '2026-01-02' },
  ];

  it('trie un texte sans tenir compte des accents', () => {
    expect(sortRows(rows, 'name').map((row) => row.name)).toEqual([
      'Banadej',
      'Dattes',
      'épices',
    ]);
  });

  it('trie un nombre et garde les vides à la fin, dans les deux sens', () => {
    expect(sortRows(rows, 'total', 'desc').map((row) => row.total)).toEqual([30, 12, null]);
    expect(sortRows(rows, 'total', 'asc').map((row) => row.total)).toEqual([12, 30, null]);
  });

  it('trie une date', () => {
    expect(sortRows(rows, 'createdAt').map((row) => row.createdAt)).toEqual([
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
    ]);
  });

  it('ne modifie pas la liste d’origine', () => {
    const copy = [...rows];
    sortRows(rows, 'name');
    expect(rows).toEqual(copy);
  });

  it('accepte un chemin imbriqué', () => {
    const nested = [{ user: { email: 'b@x.tn' } }, { user: { email: 'a@x.tn' } }];
    expect(sortRows(nested, 'user.email').map((row) => row.user.email)).toEqual([
      'a@x.tn',
      'b@x.tn',
    ]);
  });
});

describe('nextSort', () => {
  it('alterne sur la même colonne et repart en asc sur une autre', () => {
    expect(nextSort(null, 'total')).toEqual({ key: 'total', direction: 'asc' });
    expect(nextSort({ key: 'total', direction: 'asc' }, 'total')).toEqual({
      key: 'total',
      direction: 'desc',
    });
    expect(nextSort({ key: 'total', direction: 'desc' }, 'name')).toEqual({
      key: 'name',
      direction: 'asc',
    });
  });
});

describe('toCsv', () => {
  const columns = [
    { header: 'Nom', value: (row: { name: string; note: string }) => row.name },
    { header: 'Note', value: (row: { name: string; note: string }) => row.note },
  ];

  it('ajoute le BOM UTF-8 attendu par Excel', () => {
    expect(toCsv([], columns).startsWith('\uFEFF')).toBe(true);
  });

  it('entoure les cellules de guillemets et double les guillemets internes', () => {
    const csv = toCsv([{ name: 'Huile "extra"', note: 'a,b' }], columns);
    expect(csv).toContain('"Huile ""extra"""');
    // La virgule à l'intérieur d'une cellule ne crée pas de colonne.
    expect(csv.split('\r\n')[1].split('","')).toHaveLength(2);
  });

  it('écrit une valeur vide plutôt que « null » ou « undefined »', () => {
    expect(escapeCsvCell(null)).toBe('""');
    expect(escapeCsvCell(undefined)).toBe('""');
    expect(escapeCsvCell(0)).toBe('"0"');
  });

  it('sépare les lignes par CRLF', () => {
    expect(toCsv([{ name: 'A', note: 'B' }], columns).split('\r\n')).toHaveLength(2);
  });
});

describe('csvFileName', () => {
  it('date le fichier', () => {
    expect(csvFileName('commandes', new Date('2026-12-06T10:00:00Z'))).toBe(
      'commandes_2026-12-06.csv',
    );
  });
});
