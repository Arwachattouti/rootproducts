/**
 * P2-4 (audit phase 1) : chaque écran du back-office réinventait son tri et son
 * export. Seul l'annuaire clients exportait en CSV, aucun écran n'offrait de
 * tri par colonne. Ces deux primitives sont partagées ici, et testées.
 */

/** Valeur triable : chaîne, nombre, booléen, date ISO… ou vide. */
export type SortValue = string | number | boolean | null | undefined;

export type SortDirection = 'asc' | 'desc';

/**
 * Comparaison « humaine » : nombres numériquement, dates chronologiquement,
 * textes sans tenir compte des accents ni de la casse. Les valeurs vides sont
 * toujours reléguées en fin de liste, dans les deux sens — un tableau ne doit
 * pas commencer par une colonne pleine de tirets.
 */
export const compareValues = (a: SortValue, b: SortValue): number => {
  const emptyA = a === null || a === undefined || a === '';
  const emptyB = b === null || b === undefined || b === '';

  if (emptyA && emptyB) return 0;
  if (emptyA) return 1;
  if (emptyB) return -1;

  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);

  const textA = String(a);
  const textB = String(b);
  const asDateA = Date.parse(textA);
  const asDateB = Date.parse(textB);
  if (!Number.isNaN(asDateA) && !Number.isNaN(asDateB)) return asDateA - asDateB;

  return textA.localeCompare(textB, 'fr', { sensitivity: 'base', numeric: true });
};

/**
 * Trie une copie de la liste sur un champ (chemin simple ou tableau de clés).
 * Le tri est stable : à valeur égale, l'ordre d'origine est conservé.
 */
export const sortRows = <T>(
  rows: readonly T[],
  key: keyof T | string,
  direction: SortDirection = 'asc',
): T[] => {
  const pick = (row: T): SortValue => {
    const path = String(key).split('.');
    let current: unknown = row;
    for (const segment of path) {
      if (current === null || current === undefined) return undefined;
      current = (current as Record<string, unknown>)[segment];
    }
    return current as SortValue;
  };

  const factor = direction === 'asc' ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => {
      const a = pick(left.row);
      const b = pick(right.row);
      const emptyA = a === null || a === undefined || a === '';
      const emptyB = b === null || b === undefined || b === '';
      // Les vides restent en fin de liste quel que soit le sens.
      if (emptyA !== emptyB) return emptyA ? 1 : -1;
      const comparison = compareValues(a, b) * factor;
      return comparison === 0 ? left.index - right.index : comparison;
    })
    .map(({ row }) => row);
};

/** Bascule asc → desc sur la même colonne, repart en asc sur une autre. */
export const nextSort = (
  current: { key: string; direction: SortDirection } | null,
  key: string,
): { key: string; direction: SortDirection } => {
  if (current && current.key === key) {
    return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
  }
  return { key, direction: 'asc' };
};

/** Échappement CSV : guillemets doublés, valeur toujours entre guillemets. */
export const escapeCsvCell = (value: unknown): string => {
  if (value === null || value === undefined) return '""';
  return `"${String(value).replace(/"/g, '""')}"`;
};

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => unknown;
}

/**
 * Construit le contenu CSV d'un tableau.
 *
 * Le BOM UTF-8 est ajouté : sans lui, Excel ouvre les accents en mojibake
 * (« Hôtel » devient « HÃ´tel »), ce qui était déjà le cas du seul export
 * existant — on conserve ce comportement, mais centralisé et testé.
 * Les lignes sont séparées par `\r\n`, attendu par Excel.
 */
export const toCsv = <T>(rows: readonly T[], columns: readonly CsvColumn<T>[]): string => {
  const header = columns.map((column) => escapeCsvCell(column.header)).join(',');
  const body = rows.map((row) => columns.map((column) => escapeCsvCell(column.value(row))).join(','));
  return `\uFEFF${[header, ...body].join('\r\n')}`;
};

/** Nom de fichier daté : `commandes_2026-12-06.csv`. */
export const csvFileName = (prefix: string, date = new Date()): string =>
  `${prefix}_${date.toISOString().slice(0, 10)}.csv`;

/** Déclenche le téléchargement d'un contenu texte. */
export const downloadCsv = (content: string, fileName: string): void => {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
