#!/usr/bin/env node
/**
 * Jeu de données complet pour Supabase (Postgres).
 *
 * Remplace l'ancien `npm run seed` qui pointait vers `src/seeder.ts`, un
 * fichier supprimé : la commande échouait systématiquement. Ce script utilise
 * `pg` (déjà en dépendance) et applique, dans l'ordre :
 *
 *   1. le schéma (supabase/migrations/*.sql, idempotents) ;
 *   2. le catalogue de démonstration (supabase/seed_demo.sql) ;
 *   3. le catalogue réel importé (supabase/seed_real_products_2026-12-06.sql).
 *
 * Usage :
 *   cd backend && npm run seed                 # migrations + seeds
 *   cd backend && npm run seed -- --schema      # migrations seules
 *   cd backend && npm run seed -- --dry-run     # affiche sans écrire
 *
 * Variables lues depuis backend/.env :
 *   DATABASE_URL  (recommandé, chaîne de connexion Supabase « session pooler »)
 *   ou SUPABASE_URL + SUPABASE_DB_PASSWORD
 *
 * Le mot de passe n'est jamais affiché ni journalisé.
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const SUPABASE_DIR = path.join(__dirname, '..', 'supabase');
const MIGRATIONS_DIR = path.join(SUPABASE_DIR, 'migrations');
const SEED_FILES = [
  'seed_demo.sql',
  'seed_real_products_2026-12-06.sql',
];

const args = process.argv.slice(2);
const schemaOnly = args.includes('--schema');
const dryRun = args.includes('--dry-run');

const connectionString = () => {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const url = process.env.SUPABASE_URL;
  const password = process.env.SUPABASE_DB_PASSWORD;
  if (!url || !password) return null;
  // Projet Supabase : https://<ref>.supabase.co -> db.<ref>.supabase.co
  const ref = new URL(url).hostname.split('.')[0];
  return `postgresql://postgres.${ref}:${encodeURIComponent(password)}@aws-0-eu-central-1.pooler.supabase.com:5432/postgres`;
};

const sqlFiles = () => {
  const migrations = fs.readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort()
    .map((name) => path.join(MIGRATIONS_DIR, name));
  if (schemaOnly) return migrations;
  const seeds = SEED_FILES
    .map((name) => path.join(SUPABASE_DIR, name))
    .filter((file) => fs.existsSync(file));
  return [...migrations, ...seeds];
};

const main = async () => {
  const files = sqlFiles();
  if (!files.length) {
    console.error('✗ Aucun fichier SQL trouvé.');
    process.exit(1);
  }

  console.log(`→ ${files.length} fichier(s) SQL à appliquer :`);
  for (const file of files) console.log(`   · ${path.relative(process.cwd(), file)}`);

  if (dryRun) {
    console.log('✓ --dry-run : rien n’a été écrit.');
    return;
  }

  const url = connectionString();
  if (!url) {
    console.error(
      '✗ Connexion base manquante. Renseignez DATABASE_URL (ou SUPABASE_URL + SUPABASE_DB_PASSWORD) dans backend/.env.'
    );
    process.exit(1);
  }

  let Client;
  try {
    ({ Client } = require('pg'));
  } catch {
    console.error('✗ Le paquet « pg » est requis : npm install pg');
    process.exit(1);
  }

  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();
  console.log('✓ Connexion Postgres établie.');

  try {
    for (const file of files) {
      const sql = fs.readFileSync(file, 'utf8');
      const label = path.relative(SUPABASE_DIR, file);
      try {
        await client.query(sql);
        console.log(`✓ ${label}`);
      } catch (error) {
        console.error(`✗ ${label} : ${error.message}`);
        if (dryRun) continue;
        throw error;
      }
    }
    console.log('✓ Base à jour.');
  } finally {
    await client.end();
  }
};

main().catch((error) => {
  console.error('✗ Seed interrompu :', error.message);
  process.exit(1);
});
