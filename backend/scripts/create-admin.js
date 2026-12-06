#!/usr/bin/env node
/**
 * Création d'un compte administrateur ROOT history.
 *
 * Usage (le mot de passe n'apparaît jamais dans l'historique du shell) :
 *   cd backend && node scripts/create-admin.js
 *
 * Variables lues depuis backend/.env :
 *   SUPABASE_URL, SUPABASE_SECRET_KEY (ou SUPABASE_SERVICE_ROLE_KEY)
 *   ADMIN_EMAIL, ADMIN_PASSWORD (facultatives : sinon saisie interactive)
 *
 * Le hash bcrypt est calculé ici (coût 12, identique au serveur) : le mot de
 * passe n'est jamais stocké ni transmis en clair.
 * Nécessite : bcryptjs (déjà en dépendance).
 */

const path = require('path');
const readline = require('readline');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const bcrypt = require('bcryptjs');

const ask = (question, { hidden = false } = {}) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (str) => {
        if (str.includes(question)) rl.output.write(question);
        else rl.output.write('*'.repeat(str.length));
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
  });

const validatePassword = (password) => {
  if (password.length < 8) return 'au moins 8 caractères';
  if (!/[A-Z]/.test(password)) return 'au moins une majuscule';
  if (!/\d/.test(password)) return 'au moins un chiffre';
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) return 'au moins un caractère spécial';
  return null;
};

const main = async () => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('✗ SUPABASE_URL et SUPABASE_SECRET_KEY sont requis dans backend/.env');
    process.exit(1);
  }

  const email = (process.env.ADMIN_EMAIL || (await ask('Email admin : '))).toLowerCase().trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('✗ Adresse e-mail invalide.');
    process.exit(1);
  }

  const password = process.env.ADMIN_PASSWORD || (await ask('Mot de passe admin (saisie masquée) : ', { hidden: true }));
  const invalid = validatePassword(password);
  if (invalid) {
    console.error(`✗ Mot de passe trop faible : ${invalid}.`);
    process.exit(1);
  }

  const firstName = process.env.ADMIN_FIRST_NAME || (await ask('Prénom [ROOT] : ')) || 'ROOT';
  const lastName = process.env.ADMIN_LAST_NAME || (await ask('Nom [History] : ')) || 'History';

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
  const base = `${url.replace(/\/$/, '')}/rest/v1/app_users`;

  const existing = await fetch(`${base}?email=eq.${encodeURIComponent(email)}&select=id,email,role`, { headers });
  const found = await existing.json();
  if (Array.isArray(found) && found.length > 0) {
    console.error(`✗ Un compte existe déjà pour ${email} (rôle : ${found[0].role}).`);
    console.error('  Changez plutôt son rôle depuis /admin/clients, ou utilisez une autre adresse.');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const response = await fetch(base, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email,
      password_hash: passwordHash,
      first_name: firstName,
      last_name: lastName,
      role: 'admin',
      is_active: true,
      acquisition_source: 'Direct',
    }),
  });

  if (!response.ok) {
    console.error(`✗ Échec de la création (HTTP ${response.status}).`);
    process.exit(1);
  }

  const [user] = await response.json();
  console.log('\n✓ Compte administrateur créé.');
  console.log(`  Email : ${user.email}`);
  console.log(`  Rôle  : ${user.role}`);
  console.log(`  ID    : ${user.id}`);
  console.log('\n  Connectez-vous puis ouvrez /admin. Changez ce mot de passe après la première connexion.\n');
};

main().catch((error) => {
  console.error('✗ Erreur :', error.message);
  process.exit(1);
});
