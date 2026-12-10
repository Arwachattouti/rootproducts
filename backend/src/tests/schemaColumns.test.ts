/**
 * Contrat colonnes ↔ schéma SQL.
 *
 * Le tableau de bord `/admin` renvoyait 500 en production :
 * `GET /api/orders/stats?range=30d` échouait parce que la requête demandait la
 * colonne `low_stock_threshold` alors que le schéma Postgres la nomme
 * `alert_threshold`. PostgREST répond 400 (« column does not exist »), le
 * contrôleur transforme l'erreur en 500 et tout l'écran affiche « Échec de la
 * connexion ».
 *
 * Ces tests relisent les migrations SQL du dépôt et vérifient que chaque
 * colonne listée dans un `select: '...'` du backend existe réellement.
 */

import { describe, it, expect } from '@jest/globals';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const MIGRATIONS_DIR = resolve(__dirname, '../../supabase/migrations');

const readMigrations = (): string =>
  readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .map((name) => readFileSync(resolve(MIGRATIONS_DIR, name), 'utf8'))
    .join('\n');

/** Colonnes connues, par table, extraites des `create table` et des `alter table ... add column`. */
const columnsFromSchema = (sql: string): Record<string, Set<string>> => {
  const tables: Record<string, Set<string>> = {};

  const createRe = /create table (?:if not exists )?public\.(\w+)\s*\(([\s\S]*?)\n\);/g;
  for (const match of sql.matchAll(createRe)) {
    const [, table, body] = match;
    const columns = new Set<string>();
    for (const line of body.split('\n')) {
      const column = line.trim().match(/^([a-z_]+)\s+[a-z]/);
      if (column && !['constraint', 'primary', 'unique', 'foreign', 'check'].includes(column[1])) {
        columns.add(column[1]);
      }
    }
    tables[table] = columns;
  }

  const alterRe = /alter table public\.(\w+) add column if not exists (\w+)/g;
  for (const match of sql.matchAll(alterRe)) {
    const [, table, column] = match;
    tables[table] = tables[table] || new Set();
    tables[table].add(column);
  }

  return tables;
};

/** `select: 'a,b,c'` rencontrés dans les contrôleurs et services du backend. */
const selectedColumns = (): { file: string; table: string; columns: string[] }[] => {
  const sources = [
    'src/controllers/AdminController.ts',
    'src/controllers/ProductController.ts',
    'src/controllers/UserController.ts',
    'src/services/WorkshopService.ts',
    'src/services/ProducerService.ts',
    'src/services/OrderService.ts',
  ];
  const found: { file: string; table: string; columns: string[] }[] = [];

  for (const file of sources) {
    const code = readFileSync(resolve(__dirname, '..', '..', file), 'utf8');
    const re = /selectRows\(\s*'(\w+)'\s*,\s*\{[^}]*?select:\s*'([^']+)'/g;
    for (const match of code.matchAll(re)) {
      found.push({
        file,
        table: match[1],
        columns: match[2]
          .split(',')
          .map((column) => column.trim())
          // alias éventuel : `colonne:alias`
          .map((column) => column.split(':')[0].trim())
          .filter(Boolean),
      });
    }
  }
  return found;
};

/**
 * `order: 'colonne.direction'` passé tel quel à PostgREST (voir supabaseRest).
 * Une colonne de tri inexistante provoque elle aussi un 400 → 500.
 */
const orderColumns = (): { file: string; table: string; column: string }[] => {
  const dir = resolve(__dirname, '..');
  const files: string[] = [];
  for (const folder of ['controllers', 'services']) {
    for (const name of readdirSync(resolve(dir, folder))) {
      if (name.endsWith('.ts')) files.push(`${folder}/${name}`);
    }
  }

  const found: { file: string; table: string; column: string }[] = [];
  for (const file of files) {
    const code = readFileSync(resolve(dir, file), 'utf8');
    const re = /selectRows(?:<[^>]*>)?\(\s*'(\w+)'\s*,\s*\{[^{}]*?order:\s*'([\w]+)\.[a-z]+'/g;
    for (const match of code.matchAll(re)) {
      found.push({ file, table: match[1], column: match[2] });
    }
  }
  return found;
};

const toSnake = (key: string) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

/**
 * Clés de `filters: { ... }` passées à selectRows/selectOne : PostgREST les
 * convertit en colonnes (`toSnake`). Une clé fantôme renvoie 400 → 500.
 * Les valeurs `${...}` / `sql` sont ignorées, seules les clés littérales sont
 * contrôlables statiquement.
 */
const filterColumns = (): { file: string; table: string; column: string }[] => {
  const dir = resolve(__dirname, '..');
  const files: string[] = [];
  for (const folder of ['controllers', 'services']) {
    for (const name of readdirSync(resolve(dir, folder))) {
      if (name.endsWith('.ts')) files.push(`${folder}/${name}`);
    }
  }

  const found: { file: string; table: string; column: string }[] = [];
  for (const file of files) {
    const code = readFileSync(resolve(dir, file), 'utf8');
    const callRe = /select(?:Rows|One)(?:<[^>]*>)?\(\s*'(\w+)'\s*,\s*\{([\s\S]{0,600}?)\}\s*\)/g;
    for (const call of code.matchAll(callRe)) {
      const [, table, body] = call;
      // Un niveau d'accolades imbriquées est autorisé (opérateurs
      // `{ operator, value }` et ternaires d'étalement).
      const filtersMatch = body.match(/filters:\s*(\{(?:[^{}]|\{[^{}]*\})*\})/);
      if (!filtersMatch) continue;
      // Les valeurs peuvent être des opérateurs imbriqués `{ operator, value }`
      // (PostgREST gt/gte/lt…) : on les retire pour ne garder que les colonnes.
      const topLevel = filtersMatch[1].replace(/\{[^{}]*\}/g, '');
      for (const key of topLevel.matchAll(/(\w+):/g)) {
        found.push({ file, table, column: toSnake(key[1]) });
      }
    }
  }
  return found;
};

describe('schéma : les sélections explicites correspondent aux colonnes réelles', () => {
  const schema = columnsFromSchema(readMigrations());

  it('le schéma est bien lu (tables de base présentes)', () => {
    expect(Object.keys(schema)).toEqual(
      expect.arrayContaining(['products', 'orders', 'app_users', 'producers', 'workshops']),
    );
    expect(schema.products.has('alert_threshold')).toBe(true);
  });

  it('la colonne fantôme low_stock_threshold n’existe pas dans le schéma', () => {
    expect(schema.products.has('low_stock_threshold')).toBe(false);
  });

  it.each(selectedColumns())('$file — $table joint uniquement des colonnes existantes', ({ table, columns }) => {
    const known = schema[table] || new Set<string>();
    const missing = columns.filter((column) => !known.has(column));
    if (missing.length > 0) {
      throw new Error(`colonnes inconnues lues sur ${table} : ${missing.join(', ')}`);
    }
    expect(missing).toEqual([]);
  });
});

describe('tableau de bord : la requête de statistiques est valide', () => {
  it('demande alert_threshold et plus low_stock_threshold', () => {
    const code = readFileSync(resolve(__dirname, '../controllers/AdminController.ts'), 'utf8');
    const statsQuery = code.slice(0, code.indexOf('const today = startOfDay'));
    expect(statsQuery).toMatch(/select: 'id,name,count_in_stock,alert_threshold,variations,is_demo'/);
    expect(statsQuery).not.toMatch(/low_stock_threshold/);
  });
});

describe('schéma : les tris portent sur des colonnes réelles', () => {
  const schema = columnsFromSchema(readMigrations());

  it('des tris sont bien détectés (garde-fou du test lui-même)', () => {
    expect(orderColumns().length).toBeGreaterThan(0);
  });

  it.each(orderColumns().map((entry) => ({ ...entry, label: `${entry.table}.${entry.column}` })))(
    '$file — tri sur $label',
    ({ table, column }) => {
    const known = schema[table] || new Set<string>();
      if (!known.has(column)) {
        throw new Error(`tri sur une colonne inconnue : ${table}.${column}`);
      }
      expect(known.has(column)).toBe(true);
    },
  );

  it('visits se trie sur visited_at, pas sur created_at', () => {
    const code = readFileSync(resolve(__dirname, '../controllers/AdminController.ts'), 'utf8');
    expect(code).toMatch(/selectRows\('visits',\s*\{[^}]*order:\s*'visited_at\.desc'/);
    expect(code).not.toMatch(/visits',\s*\{[^}]*order:\s*'created_at/);
  });
});

describe('schéma : les filtres portent sur des colonnes réelles', () => {
  const schema = columnsFromSchema(readMigrations());

  it('des filtres sont bien détectés (garde-fou du test lui-même)', () => {
    expect(filterColumns().length).toBeGreaterThan(0);
  });

  it.each(filterColumns().map((entry) => ({ ...entry, label: `${entry.table}.${entry.column}` })))(
    '$file — filtre sur $label',
    ({ table, column }) => {
      const known = schema[table] || new Set<string>();
      if (!known.has(column)) {
        throw new Error(`filtre sur une colonne inconnue : ${table}.${column}`);
      }
      expect(known.has(column)).toBe(true);
    },
  );
});
