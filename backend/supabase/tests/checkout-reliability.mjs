// PostgreSQL en mémoire : aucune connexion aux données de production.
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create table public.app_users(id text primary key, is_active boolean not null, phone text);
  create table public.products(id text primary key, name text not null, price numeric(12,3) not null, variations jsonb not null default '[]', images jsonb not null default '[]', count_in_stock integer not null, is_demo boolean not null default false);
  create table public.coupons(id text primary key, code text, discount_type text, discount_value numeric(12,3), min_order_value numeric(12,3), max_uses integer, used_count integer, is_active boolean, expires_at timestamptz, is_demo boolean not null default false);
  create table public.orders(id text primary key default gen_random_uuid()::text, user_id text, items jsonb, shipping_address jsonb, total numeric(12,3), discount_applied numeric(12,3), coupon_code text, idempotency_key text, customer_phone text, status text not null default 'pending', is_demo boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(user_id,idempotency_key));
  create table public.carts(user_id text primary key, items jsonb);
  create table public.store_settings(id text primary key, standard_shipping_cost numeric(12,3), free_shipping_threshold numeric(12,3));
  insert into public.app_users values ('user-test', true, '11111111');
  insert into public.products(id,name,price,variations,images,count_in_stock) values
    ('plain','Produit simple',5.5,'[]','[]',20),
    ('var','Produit format',4,'[{"weight":"Grand","price":7,"countInStock":5}]','[]',0),
    ('other','Autre',3,'[]','[]',10),
    ('threshold','Seuil exact',25,'[]','[]',5),
    ('below-threshold','Sous le seuil',24.999,'[]','[]',5);
  insert into public.products(id,name,price,variations,images,count_in_stock,is_demo) values ('demo','Démo',2,'[]','[]',10,true);
  insert into public.carts values ('user-test','[{"product":"plain","quantity":1},{"product":"var","variationId":"var-variation-1","quantity":3},{"product":"other","quantity":1}]');
  insert into public.store_settings values ('default',5,25);
  insert into public.coupons values ('coupon','TEST10','percentage',10,0,null,0,true,null,false), ('demo-coupon','DEMO','fixed',2,0,null,0,true,null,true);
`);
const migration = await readFile(new URL('../migrations/202612300001_checkout_reliability.sql', import.meta.url), 'utf8');
await db.exec(migration);
const orderNumbers = await readFile(new URL('../migrations/202612300002_order_numbers.sql', import.meta.url), 'utf8');
await db.exec(orderNumbers);
await db.exec(`
do $$
declare
  items jsonb := '[{"product":"plain","quantity":1},{"product":"var","variationId":"var-variation-1","quantity":2}]';
  address jsonb := '{"street":"12 rue du Marché","city":"Tunis","postalCode":"1000","country":"Tunisie","phone":"20123456"}';
  first_order jsonb;
  replay jsonb;
  remaining jsonb;
  cnt integer;
begin
  first_order := public.create_order('user-test', items, address, null, 'test-key');
  if (first_order->>'order_number')::integer is distinct from 1 then raise exception 'numéro de commande absent du retour RPC: %', first_order; end if;
  if (first_order->>'total')::numeric <> 24.5 or (first_order->>'shipping_cost')::numeric <> 5 then raise exception 'mauvais total: %', first_order; end if;
  if first_order->>'customer_phone' <> '20123456' then raise exception 'téléphone perdu'; end if;
  if (select count_in_stock from public.products where id='plain') <> 19 then raise exception 'stock produit erroné'; end if;
  if (select (variations->0->>'countInStock')::integer from public.products where id='var') <> 3 then raise exception 'stock variante erroné'; end if;
  select c.items into remaining from public.carts c where user_id='user-test';
  if remaining <> '[{"product":"var","variationId":"var-variation-1","quantity":3},{"product":"other","quantity":1}]'::jsonb then raise exception 'panier modifié à tort: %', remaining; end if;
  if (select version from public.carts where user_id='user-test') <> 1 then raise exception 'version du panier non incrémentée au checkout'; end if;
  update public.carts set items='[]' where user_id='user-test' and version=0;
  if found then raise exception 'écriture concurrente obsolète acceptée'; end if;
  update public.carts c set items=c.items where user_id='user-test' and version=1;
  if not found or (select version from public.carts where user_id='user-test') <> 2 then raise exception 'comparaison de version incorrecte'; end if;
  replay := public.create_order('user-test', items, address, null, 'test-key');
  if replay->>'id' <> first_order->>'id' or replay->>'order_number' is distinct from first_order->>'order_number' or replay->>'was_replayed' <> 'true' then raise exception 'reprise non idempotente'; end if;
  select count(*) into cnt from public.orders;
  if cnt <> 1 or (select count_in_stock from public.products where id='plain') <> 19 then raise exception 'doublon ou stock décrémenté deux fois'; end if;
  begin
    perform public.create_order('user-test', items, address || '{"city":"Sousse"}'::jsonb, null, 'test-key');
    raise exception 'conflit attendu';
  exception when sqlstate '22023' then
    if sqlerrm <> 'ORDER_IDEMPOTENCY_CONFLICT' then raise; end if;
  end;
  begin
    perform public.create_order('user-test', '[{"product":"plain","quantity":1},{"product":"var","quantity":1}]', address, null, 'bad-variant');
    raise exception 'format requis attendu';
  exception when sqlstate '22023' then
    if sqlerrm <> 'PRODUCT_VARIATION_REQUIRED' then raise; end if;
  end;
  if (select count_in_stock from public.products where id='plain') <> 19 then raise exception 'rollback stock échoué'; end if;
  begin
    perform public.create_order('user-test', '[{"product":"demo","quantity":1}]', address, null, 'demo-key');
    raise exception 'produit démo accepté';
  exception when sqlstate '23503' then
    if sqlerrm <> 'PRODUCT_NOT_FOUND' then raise; end if;
  end;
  begin
    perform public.create_order('user-test', '[{"product":"plain","quantity":1}]', address, 'DEMO', 'demo-coupon-key');
    raise exception 'coupon démo accepté';
  exception when sqlstate '22023' then
    if sqlerrm <> 'INVALID_COUPON' then raise; end if;
  end;
  if (select count_in_stock from public.products where id='plain') <> 19 then raise exception 'rollback du coupon démo échoué'; end if;
  first_order := public.create_order('user-test', '[{"product":"plain","quantity":5}]', address, null, 'free-shipping');
  if (first_order->>'order_number')::integer is distinct from 2 then raise exception 'numéro consommé à tort'; end if;
  if (first_order->>'total')::numeric <> 27.5 or (first_order->>'shipping_cost')::numeric <> 0 then raise exception 'livraison gratuite erronée'; end if;
  replay := public.cancel_order(first_order->>'id');
  if replay->>'status' <> 'cancelled' or replay->>'order_number' is distinct from first_order->>'order_number' or (select count_in_stock from public.products where id='plain') <> 19 then raise exception 'annulation sans restitution du stock ou numéro modifié'; end if;
  replay := public.cancel_order(first_order->>'id');
  if (select count_in_stock from public.products where id='plain') <> 19 then raise exception 'stock restitué deux fois'; end if;
  first_order := public.create_order('user-test', '[{"product":"plain","quantity":2}]', address, 'TEST10', 'coupon-test');
  if (first_order->>'total')::numeric <> 14.9 or (first_order->>'discount_applied')::numeric <> 1.1 then raise exception 'réduction erronée: %', first_order; end if;
  replay := public.create_order('user-test', '[{"product":"plain","quantity":2}]', address, 'TEST10', 'coupon-test');
  if (select used_count from public.coupons where id='coupon') <> 1 then raise exception 'coupon comptabilisé deux fois'; end if;
  replay := public.cancel_order(first_order->>'id');
  replay := public.cancel_order(first_order->>'id');
  if (select used_count from public.coupons where id='coupon') <> 0 or (select count_in_stock from public.products where id='plain') <> 19 then
    raise exception 'annulation coupon/stock non idempotente';
  end if;
  first_order := public.create_order('user-test', '[{"product":"var","variationId":"var-variation-1","quantity":1}]', address, null, 'variant-cancel');
  replay := public.cancel_order(first_order->>'id');
  if (select (variations->0->>'countInStock')::integer from public.products where id='var') <> 3 then raise exception 'stock du format non restitué'; end if;
  first_order := public.create_order('user-test', '[{"product":"var","variationId":"var-variation-1","quantity":1}]', address, null, 'changed-variant');
  update public.products set variations=jsonb_set(variations, '{0,weight}', '"Petit"') where id='var';
  begin
    perform public.cancel_order(first_order->>'id');
    raise exception 'annulation du mauvais format acceptée';
  exception when sqlstate '22023' then
    if sqlerrm <> 'CANCEL_VARIATION_UNAVAILABLE' then raise; end if;
  end;
  if (select status from public.orders where id=first_order->>'id') <> 'pending' or
     (select (variations->0->>'countInStock')::integer from public.products where id='var') <> 2 then
    raise exception 'annulation invalide a modifié le stock';
  end if;
  insert into public.orders(id,user_id,items,shipping_address,total,is_demo) values ('demo-order','user-test','[]',address,0,true);
  begin
    perform public.cancel_order('demo-order');
    raise exception 'annulation démo acceptée';
  exception when sqlstate '22023' then
    if sqlerrm <> 'DEMO_ORDER' then raise; end if;
  end;
  if (select status from public.orders where id='demo-order') <> 'pending' then raise exception 'commande démo modifiée'; end if;
  -- Tarifs standard confirmés : le seuil de 25 DT s'apprécie après remise.
  first_order := public.create_order('user-test', '[{"product":"below-threshold","quantity":1}]', address, null, 'shipping-below');
  if (first_order->>'shipping_cost')::numeric <> 5 or (first_order->>'total')::numeric <> 29.999 then raise exception 'frais sous le seuil incorrects: %', first_order; end if;
  first_order := public.create_order('user-test', '[{"product":"threshold","quantity":1}]', address, null, 'shipping-exact');
  if (first_order->>'shipping_cost')::numeric <> 0 or (first_order->>'total')::numeric <> 25 then raise exception 'gratuité au seuil incorrecte: %', first_order; end if;
  first_order := public.create_order('user-test', '[{"product":"threshold","quantity":1}]', address, 'TEST10', 'shipping-discount');
  if (first_order->>'discount_applied')::numeric <> 2.5 or (first_order->>'shipping_cost')::numeric <> 5 or (first_order->>'total')::numeric <> 27.5 then
    raise exception 'seuil après réduction incorrect: %', first_order;
  end if;
end $$;
`);
console.log('Migration PostgreSQL : totaux, téléphone, variantes, rollback, version du panier, démos et idempotence vérifiés.');
await db.close();
