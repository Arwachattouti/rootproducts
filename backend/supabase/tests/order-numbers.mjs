// Base PostgreSQL synthétique en mémoire : aucune donnée de production.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const migration = await readFile(new URL('../migrations/202612300002_order_numbers.sql', import.meta.url), 'utf8');
const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create table public.orders (
    id text primary key,
    user_id text not null,
    is_demo boolean not null default false,
    status text not null default 'pending',
    created_at timestamptz not null,
    updated_at timestamptz not null
  );
  create function public.set_updated_at() returns trigger language plpgsql as $$
  begin new.updated_at := now(); return new; end $$;
  create trigger set_updated_at before update on public.orders
    for each row execute function public.set_updated_at();
  insert into public.orders values
    ('real-b', 'user-b', false, 'pending', '2026-01-01', '2026-01-05'),
    ('demo-a', 'demo-user', true, 'pending', '2025-01-01', '2025-01-02'),
    ('real-a', 'user-a', false, 'confirmed', '2026-01-01', '2026-01-04'),
    ('demo-b', 'demo-user', true, 'pending', '2025-02-01', '2025-02-02');
`);

await db.exec(migration);
let result = await db.query(`
  select id, user_id, is_demo, status, order_number,
         to_char(updated_at at time zone 'UTC', 'YYYY-MM-DD') as updated_date
    from public.orders order by id
`);
assert.deepEqual(result.rows, [
  { id: 'demo-a', user_id: 'demo-user', is_demo: true, status: 'pending', order_number: null, updated_date: '2025-01-02' },
  { id: 'demo-b', user_id: 'demo-user', is_demo: true, status: 'pending', order_number: null, updated_date: '2025-02-02' },
  { id: 'real-a', user_id: 'user-a', is_demo: false, status: 'confirmed', order_number: 1, updated_date: '2026-01-04' },
  { id: 'real-b', user_id: 'user-b', is_demo: false, status: 'pending', order_number: 2, updated_date: '2026-01-05' },
]);

result = await db.query(`
  select tgenabled, has_table_privilege('service_role', 'public.order_number_counter', 'UPDATE') as service_can_update_counter,
         has_function_privilege('authenticated', 'public.assign_order_number()', 'EXECUTE') as client_can_execute_trigger
    from pg_trigger where tgrelid = 'public.orders'::regclass and tgname = 'set_updated_at'
`);
assert.deepEqual(result.rows[0], { tgenabled: 'O', service_can_update_counter: false, client_can_execute_trigger: false });

// Une démo ne consomme aucun numéro ; une transaction annulée non plus.
await db.exec(`
  insert into public.orders(id,user_id,is_demo,created_at,updated_at)
    values ('demo-c','demo-user',true,now(),now());
  begin;
  insert into public.orders(id,user_id,created_at,updated_at)
    values ('rolled-back','user-c',now(),now());
  rollback;
`);
result = await db.query(`
  insert into public.orders(id,user_id,created_at,updated_at)
  values ('real-c','user-c',now(),now()) returning order_number
`);
assert.equal(result.rows[0].order_number, 3);

// Une suppression ne rend pas un ancien numéro disponible à une autre commande.
await db.exec("delete from public.orders where id = 'real-c'");
result = await db.query(`
  insert into public.orders(id,user_id,created_at,updated_at)
  values ('real-d','user-d',now(),now()) returning order_number
`);
assert.equal(result.rows[0].order_number, 4);

await db.exec(`
  do $$ begin
    begin
      update public.orders set order_number = 25 where id = 'real-a';
      raise exception 'La modification manuelle du numéro aurait dû échouer';
    exception when sqlstate '22023' then
      if sqlerrm <> 'ORDER_NUMBER_IMMUTABLE' then raise; end if;
    end;
    begin
      update public.orders set is_demo = true where id = 'real-a';
      raise exception 'La modification du type aurait dû échouer';
    exception when sqlstate '22023' then
      if sqlerrm <> 'ORDER_NUMBER_IMMUTABLE' then raise; end if;
    end;
    begin
      insert into public.orders(id,user_id,created_at,updated_at,order_number)
        values ('forged','user-a',now(),now(),99);
      raise exception 'Le numéro imposé aurait dû être refusé';
    exception when sqlstate '22023' then
      if sqlerrm <> 'ORDER_NUMBER_AUTOMATIC' then raise; end if;
    end;
  end $$;
  update public.orders set status = 'shipped' where id = 'real-a';
`);
result = await db.query("select order_number, status from public.orders where id = 'real-a'");
assert.deepEqual(result.rows[0], { order_number: 1, status: 'shipped' });

// Rejouer la migration ne renumérote rien et ne ramène pas le compteur en arrière.
await db.exec(migration);
result = await db.query("select order_number from public.orders where id = 'real-d'");
assert.equal(result.rows[0].order_number, 4);
result = await db.query(`
  insert into public.orders(id,user_id,created_at,updated_at)
  values ('real-e','user-e',now(),now()) returning order_number
`);
assert.equal(result.rows[0].order_number, 5);

console.log('Numéros de commande : reprise, démos, rollback, unicité, immuabilité et idempotence vérifiés.');
await db.close();
