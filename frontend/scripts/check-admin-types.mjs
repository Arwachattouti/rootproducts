#!/usr/bin/env node
/**
 * Vérification TypeScript restreinte au back-office.
 *
 * Le dépôt porte des erreurs de typage préexistantes hors périmètre (site
 * public, hooks analytics, hocs…) : `tsc -p tsconfig.app.json` échoue donc
 * globalement, même quand le back-office est sain. Ce script lance le
 * compilateur et n'échoue que si une erreur concerne un fichier du back-office
 * (`src/pages/admin/**`, `src/components/admin/**`, `src/features/admin/**`).
 *
 * Usage : node scripts/check-admin-types.mjs
 */
import { spawnSync } from 'node:child_process';

const ADMIN_PATTERN = /^src\/(pages\/admin|components\/admin|features\/admin)\//;

const result = spawnSync('npx', ['tsc', '-p', 'tsconfig.app.json', '--noEmit'], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
});

const output = `${result.stdout || ''}${result.stderr || ''}`;
const errors = output.split('\n').filter((line) => /error TS\d+/.test(line));
const adminErrors = errors.filter((line) => ADMIN_PATTERN.test(line));

console.log(`Erreurs TypeScript totales (périmètre hors back-office inclus) : ${errors.length}`);
console.log(`Erreurs TypeScript dans le back-office : ${adminErrors.length}`);

if (adminErrors.length > 0) {
  for (const line of adminErrors) console.error(`  ${line}`);
  process.exit(1);
}
