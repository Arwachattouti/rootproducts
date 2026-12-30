// Test de concurrence opt-in : uniquement une base PostgreSQL locale jetable,
// vide et nommée rootproducts_order_numbers_test. Ne jamais viser la production.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

const connectionString = process.env.ORDER_NUMBERS_TEST_URL;
if (!connectionString) throw new Error('Définir ORDER_NUMBERS_TEST_URL vers une base PostgreSQL locale jetable.');
const url = new URL(connectionString);
if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.pathname !== '/rootproducts_order_numbers_test') {
  throw new Error('Seule la base locale rootproducts_order_numbers_test est autorisée.');
}
const pool = new pg.Pool({ connectionString, max: 32 });
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const blocked = async (promise) => Promise.race([promise.then(() => false, () => false), delay(150).then(() => true)]);
const migration = await readFile(new URL('../migrations/202612300002_order_numbers.sql', import.meta.url), 'utf8');
const checkoutMigration = await readFile(new URL('../migrations/202612300001_checkout_reliability.sql', import.meta.url), 'utf8');
let a;
let b;

try {
  const initial = await pool.query("select to_regclass('public.orders') as orders, to_regclass('public.order_number_counter') as counter");
  if (initial.rows[0].orders || initial.rows[0].counter) throw new Error('La base de test doit être vide.');
  await pool.query(`
    do $$ begin
      if not exists (select from pg_roles where rolname='anon') then create role anon; end if;
      if not exists (select from pg_roles where rolname='authenticated') then create role authenticated; end if;
      if not exists (select from pg_roles where rolname='service_role') then create role service_role; end if;
    end $$;
    create table public.app_users(id text primary key, is_active boolean not null, phone text);
    create table public.products(id text primary key, name text not null, price numeric(12,3) not null, variations jsonb not null default '[]', images jsonb not null default '[]', count_in_stock integer not null, is_demo boolean not null default false);
    create table public.coupons(id text primary key, code text, discount_type text, discount_value numeric(12,3), min_order_value numeric(12,3), max_uses integer, used_count integer, is_active boolean, expires_at timestamptz, is_demo boolean not null default false);
    create table public.orders(id text primary key default gen_random_uuid()::text, user_id text, items jsonb, shipping_address jsonb, total numeric(12,3), discount_applied numeric(12,3), coupon_code text, idempotency_key text, customer_phone text, status text not null default 'pending', is_demo boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(user_id,idempotency_key));
    create table public.carts(user_id text primary key, items jsonb);
    create table public.store_settings(id text primary key, standard_shipping_cost numeric(12,3), free_shipping_threshold numeric(12,3));
    create function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
    create trigger set_updated_at before update on public.orders for each row execute function public.set_updated_at();
    insert into public.orders(id,user_id,is_demo,created_at,updated_at) values
      ('real-a','user-a',false,'2026-01-01','2026-01-03'),
      ('real-b','user-b',false,'2026-01-02','2026-01-04'),
      ('demo-a','demo',true,'2025-01-01','2025-01-02');
    insert into public.app_users values ('rpc-user',true,'20123456');
    insert into public.products(id,name,price,count_in_stock) values ('rpc-product','Produit',5,10);
    insert into public.carts values ('rpc-user','[]');
    insert into public.store_settings values ('default',5,25);
  `);
  await pool.query(checkoutMigration);

  // Une insertion concurrente attend que la reprise historique ait commité.
  a = await pool.connect();
  b = await pool.connect();
  await a.query('begin');
  await a.query(migration);
  const duringMigration = b.query("insert into public.orders(id,user_id) values ('during-migration','user-c') returning order_number");
  assert.equal(await blocked(duringMigration), true, 'La migration doit bloquer les écritures concurrentes');
  await a.query('commit');
  assert.equal((await duringMigration).rows[0].order_number, 3);
  let result = await pool.query("select id, order_number, to_char(updated_at at time zone 'UTC','YYYY-MM-DD') as updated_date from public.orders where id in ('real-a','real-b','demo-a') order by id");
  assert.deepEqual(result.rows, [
    { id: 'demo-a', order_number: null, updated_date: '2025-01-02' },
    { id: 'real-a', order_number: 1, updated_date: '2026-01-03' },
    { id: 'real-b', order_number: 2, updated_date: '2026-01-04' },
  ]);

  // Le compteur est transactionnel : une requête concurrente attend le rollback
  // et récupère le numéro non utilisé, sans trou ni doublon.
  await a.query('begin');
  const rolledBack = await a.query("insert into public.orders(id,user_id) values ('rolled-back','user-d') returning order_number");
  assert.equal(rolledBack.rows[0].order_number, 4);
  const afterRollback = b.query("insert into public.orders(id,user_id) values ('after-rollback','user-e') returning order_number");
  assert.equal(await blocked(afterRollback), true, 'Le compteur doit sérialiser les insertions');
  await a.query('rollback');
  assert.equal((await afterRollback).rows[0].order_number, 4);
  a.release(); a = undefined;
  b.release(); b = undefined;

  const simultaneous = await Promise.all(Array.from({ length: 24 }, (_, index) =>
    pool.query('insert into public.orders(id,user_id) values ($1,$2) returning order_number', [`parallel-${index}`, `user-${index}`]),
  ));
  assert.deepEqual(simultaneous.map((entry) => entry.rows[0].order_number).sort((x, y) => x - y),
    Array.from({ length: 24 }, (_, index) => index + 5));
  result = await pool.query("insert into public.orders(id,user_id,is_demo) values ('demo-new','demo',true) returning order_number");
  assert.equal(result.rows[0].order_number, null);

  // Le rôle de l'application ne peut pas modifier le compteur directement, mais
  // son insertion déclenche bien l'attribution via la fonction SECURITY DEFINER.
  await pool.query('grant select, insert on public.orders to service_role');
  a = await pool.connect();
  await a.query('set role service_role');
  result = await a.query("insert into public.orders(id,user_id) values ('service-order','service') returning order_number");
  assert.equal(result.rows[0].order_number, 29);
  await a.query('reset role');
  a.release(); a = undefined;

  // Deux tentatives simultanées avec la même clé du checkout doivent renvoyer
  // la même commande et le même numéro, sans décrémenter deux fois le stock.
  const items = JSON.stringify([{ product: 'rpc-product', quantity: 1 }]);
  const address = JSON.stringify({ street: 'Rue test', city: 'Tunis', postalCode: '1000', country: 'Tunisie', phone: '20123456' });
  const place = () => pool.query('select public.create_order($1,$2::jsonb,$3::jsonb,$4,$5) as value', ['rpc-user', items, address, null, 'same-key']);
  const replays = (await Promise.all([place(), place()])).map((entry) => entry.rows[0].value);
  assert.equal(replays[0].id, replays[1].id);
  assert.equal(replays[0].order_number, 30);
  assert.equal(replays[1].order_number, 30);
  assert.deepEqual(replays.map((entry) => entry.was_replayed).sort(), [false, true]);
  result = await pool.query("select count_in_stock from public.products where id='rpc-product'");
  assert.equal(result.rows[0].count_in_stock, 9);

  // Un numéro supprimé ne peut pas être réattribué, même après une seconde migration.
  await pool.query("delete from public.orders where id = 'service-order'");
  await pool.query(migration);
  result = await pool.query("insert into public.orders(id,user_id) values ('after-repeat','user-z') returning order_number");
  assert.equal(result.rows[0].order_number, 31);
  result = await pool.query('select count(*)::int as total, count(distinct order_number)::int as unique_numbers from public.orders where not is_demo');
  assert.equal(result.rows[0].total, result.rows[0].unique_numbers);
  console.log('PostgreSQL : migration concurrente, rollback, 24 insertions simultanées, rôle applicatif et reprise du checkout vérifiés.');
} finally {
  if (a) { await a.query('rollback').catch(() => {}); a.release(); }
  if (b) { await b.query('rollback').catch(() => {}); b.release(); }
  await pool.end();
}
