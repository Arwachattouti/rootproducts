// Base PostgreSQL en mémoire, données exclusivement synthétiques : aucun accès distant.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const db = new PGlite({ extensions: { pgcrypto } });
try {
  await db.exec('create role anon; create role authenticated; create role service_role;');
  const directory = new URL('../migrations/', import.meta.url);
  const migrations = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
  for (const name of migrations) {
    if (name === '202612300003_shipping_configuration_guard.sql') {
      // Une configuration synthétique antérieure ne doit pas être modifiée.
      await db.exec("insert into public.store_settings(id, standard_shipping_cost, free_shipping_threshold, express_shipping_cost) values ('default', 6.125, 30.250, 7.875)");
    }
    try { await db.exec(await readFile(new URL(name, directory), 'utf8')); }
    catch (error) { throw new Error(`Échec de la migration locale ${name}: ${error.message}`, { cause: error }); }
  }
  const schema = await db.query(`
    select column_name, is_nullable, column_default
      from information_schema.columns
     where table_schema = 'public' and table_name = 'store_settings'
       and column_name in ('standard_shipping_cost','free_shipping_threshold','express_shipping_cost')
     order by column_name
  `);
  assert.deepEqual(schema.rows.map(({ column_name, is_nullable }) => [column_name, is_nullable]), [
    ['express_shipping_cost', 'YES'], ['free_shipping_threshold', 'NO'], ['standard_shipping_cost', 'NO'],
  ]);
  assert(schema.rows.every(({ column_default }) => column_default === null), 'Un tarif implicite subsiste dans le schéma');

  // Le contrat du panier suppose que la colonne est toujours un tableau,
  // y compris [] pour un produit créé sans format explicite.
  await db.exec("insert into public.products(id, name, description, category, price) values ('contrat-format-test','Produit synthétique','Description de test','test',5)");
  const product = await db.query("select variations from public.products where id='contrat-format-test'");
  assert.deepEqual(product.rows[0].variations, []);
  await assert.rejects(db.exec("update public.products set variations=null where id='contrat-format-test'"), /null value/i);
  await assert.rejects(db.exec("update public.products set variations='{}' where id='contrat-format-test'"), /check constraint/i);
  let saved = await db.query("select standard_shipping_cost::text, free_shipping_threshold::text, express_shipping_cost::text, email_notifications, accept_credit_cards from public.store_settings where id='default'");
  assert.deepEqual(saved.rows[0], { standard_shipping_cost: '6.125', free_shipping_threshold: '30.250', express_shipping_cost: '7.875', email_notifications: true, accept_credit_cards: true });

  // Même sur une base neuve, le seed de démonstration ne crée pas de tarif.
  await db.exec('delete from public.store_settings');
  const demoSeed = await readFile(new URL('../seed_demo.sql', import.meta.url), 'utf8');
  await db.exec(demoSeed);
  await db.exec(demoSeed);
  assert.equal((await db.query('select count(*)::int as count from public.store_settings')).rows[0].count, 0);
  await assert.rejects(db.exec("insert into public.store_settings(id) values ('default')"), /null value/i);
  await db.exec("insert into public.store_settings(id, standard_shipping_cost, free_shipping_threshold) values ('default', 5, 25)");
  saved = await db.query("select express_shipping_cost, email_notifications, order_notifications, stock_alerts, newsletter_enabled, accept_credit_cards, accept_paypal, accept_bank_transfer from public.store_settings where id='default'");
  assert.deepEqual(saved.rows[0], {
    express_shipping_cost: null, email_notifications: false, order_notifications: false, stock_alerts: false,
    newsletter_enabled: false, accept_credit_cards: false, accept_paypal: false, accept_bank_transfer: false,
  }, 'Le tarif express et les options non choisies ne doivent pas être inventés');
  const functions = await db.query(`
    select p.proname,
           has_function_privilege('service_role', p.oid, 'EXECUTE') as service_execute,
           has_function_privilege('authenticated', p.oid, 'EXECUTE') as client_execute
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('create_order','create_order_with_confirmed_total','cancel_order')
     order by p.proname
  `);
  assert.deepEqual(functions.rows.map(({ proname, service_execute, client_execute }) => [proname, service_execute, client_execute]), [
    ['cancel_order', true, false], ['create_order', true, false], ['create_order_with_confirmed_total', true, false],
  ]);
  console.log(`Chaîne complète : ${migrations.length} migrations appliquées sur une base jetable ; tarifs sans défaut et permissions vérifiés.`);
} finally { await db.close(); }
