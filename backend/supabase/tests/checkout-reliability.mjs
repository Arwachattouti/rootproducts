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
  create table public.store_settings(id text primary key, standard_shipping_cost numeric(12,3), free_shipping_threshold numeric(12,3), express_shipping_cost numeric(12,3), email_notifications boolean default true, order_notifications boolean default true, stock_alerts boolean default true, newsletter_enabled boolean default true, accept_credit_cards boolean default true, accept_paypal boolean default false, accept_bank_transfer boolean default false);
  insert into public.app_users values ('user-test', true, '11111111');
  insert into public.products(id,name,price,variations,images,count_in_stock) values
    ('plain','Produit simple',5.5,'[]','[]',20),
    ('var','Produit format',4,'[{"weight":"Grand","price":7,"countInStock":5}]','[]',0),
    ('other','Autre',3,'[]','[]',10),
    ('threshold','Seuil exact',25,'[]','[]',5),
    ('below-threshold','Sous le seuil',24.999,'[]','[]',5);
  insert into public.products(id,name,price,variations,images,count_in_stock,is_demo) values ('demo','Démo',2,'[]','[]',10,true);
  insert into public.carts values ('user-test','[{"product":"plain","quantity":1},{"product":"var","variationId":"var-variation-1","quantity":3},{"product":"other","quantity":1}]');
  insert into public.store_settings(id, standard_shipping_cost, free_shipping_threshold, express_shipping_cost) values ('default',5,25,null);
  insert into public.coupons values ('coupon','TEST10','percentage',10,0,null,0,true,null,false), ('demo-coupon','DEMO','fixed',2,0,null,0,true,null,true);
`);
const migration = await readFile(new URL('../migrations/202612300001_checkout_reliability.sql', import.meta.url), 'utf8');
await db.exec(migration);
const orderNumbers = await readFile(new URL('../migrations/202612300002_order_numbers.sql', import.meta.url), 'utf8');
await db.exec(orderNumbers);
const shippingGuard = await readFile(new URL('../migrations/202612300003_shipping_configuration_guard.sql', import.meta.url), 'utf8');
await db.exec(shippingGuard);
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

// Les lignes masquées ne sont pas supprimées implicitement par la RPC ; si
// une ligne introuvable est envoyée, les écritures des autres lignes annulent.
// Vérifier aussi zéro explicite et repli d'une variante NULL vers le produit.
await db.exec(`
  insert into public.app_users values ('user-hidden', true, '11111111');
  insert into public.products(id,name,price,variations,images,count_in_stock) values
    ('free-variant','Produit test',9,'[{"weight":"Base","price":null,"countInStock":2},{"weight":"Gratuit","price":0,"countInStock":2}]','[]',0),
    ('bad-variant','Prix invalides',9,'[{"price":-1,"countInStock":2},{"price":1.2345,"countInStock":2},{"price":"NaN","countInStock":2},{"price":"incorrect","countInStock":2},{"price":"Infinity","countInStock":2}]','[]',0);
  insert into public.carts(user_id,items) values ('user-hidden',
    '[{"product":"free-variant","variationId":"free-variant-variation-2","quantity":1},{"product":"zz-supprime","quantity":1},{"product":"demo","quantity":1}]');
  do $$
  declare
    address jsonb := '{"street":"12 rue du Marché","city":"Tunis","postalCode":"1000","country":"Tunisie","phone":"20123456"}';
    result jsonb;
    count_before integer;
    counter_before integer;
    cart_before jsonb;
    invalid_index integer;
  begin
    select count(*) into count_before from public.orders;
    select last_number into counter_before from public.order_number_counter where singleton;
    select items into cart_before from public.carts where user_id='user-hidden';
    for invalid_index in 1..5 loop
      begin
        perform public.create_order_with_confirmed_total('user-hidden',
          jsonb_build_array(jsonb_build_object('product','bad-variant','variationId','bad-variant-variation-' || invalid_index,'quantity',1)),
          address, null, 'bad-price-' || invalid_index, 0);
        raise exception 'prix invalide accepté: %', invalid_index;
      exception when sqlstate '22023' then
        if sqlerrm <> 'PRODUCT_PRICE_UNAVAILABLE' then raise; end if;
      end;
      if (select (variations->(invalid_index - 1)->>'countInStock')::integer from public.products where id='bad-variant') <> 2 then
        raise exception 'stock modifié pour un prix invalide: %', invalid_index;
      end if;
    end loop;
    begin
      perform public.create_order_with_confirmed_total('user-hidden',
        '[{"product":"free-variant","variationId":"free-variant-variation-2","quantity":1},{"product":"zz-supprime","quantity":1}]',
        address, null, 'hidden-invalid', 0);
      raise exception 'produit supprimé accepté';
    exception when sqlstate '23503' then
      if sqlerrm <> 'PRODUCT_NOT_FOUND' then raise; end if;
    end;
    if (select count(*) from public.orders) <> count_before
       or (select last_number from public.order_number_counter where singleton) <> counter_before
       or (select (variations->1->>'countInStock')::integer from public.products where id='free-variant') <> 2
       or (select items from public.carts where user_id='user-hidden') is distinct from cart_before then
      raise exception 'échec du rollback pour une ligne indisponible';
    end if;
    result := public.create_order_with_confirmed_total('user-hidden',
      '[{"product":"free-variant","variationId":"free-variant-variation-2","quantity":1}]',
      address, null, 'zero-variant', 0);
    if (result->>'total')::numeric <> 0 or (result->'items'->0->>'price')::numeric <> 0 then
      raise exception 'prix de variante explicitement nul mal interprété: %', result;
    end if;
    if (select items from public.carts where user_id='user-hidden') <>
      '[{"product":"zz-supprime","quantity":1},{"product":"demo","quantity":1}]'::jsonb then
      raise exception 'une commande partielle a supprimé les lignes masquées';
    end if;
    result := public.create_order_with_confirmed_total('user-hidden',
      '[{"product":"free-variant","variationId":"free-variant-variation-1","quantity":1}]',
      address, null, 'null-variant', 14000);
    if (result->>'total')::numeric <> 14 or (result->'items'->0->>'price')::numeric <> 9 then
      raise exception 'repli du prix de variante NULL incorrect: %', result;
    end if;
  end $$;
`);

// Un JSON de formats ambigu ne doit jamais pouvoir être commandé directement,
// même avec un total confirmé ; aucune écriture partielle ne doit subsister.
await db.exec(`
  insert into public.app_users values ('user-structure', true, '11111111');
  insert into public.products(id,name,price,variations,images,count_in_stock) values
    ('aaa-good','Produit valide',4,'[]','[]',5),
    ('bad-structure','Formats malformés',7,'[]','[]',0);
  insert into public.carts(user_id,items) values ('user-structure', '[{"product":"aaa-good","quantity":1}]');
  do $$
  declare
    address jsonb := '{"street":"12 rue du Marché","city":"Tunis","postalCode":"1000","country":"Tunisie","phone":"20123456"}';
    invalid jsonb;
    order_count integer;
    counter_before integer;
    cart_before jsonb;
  begin
    select count(*) into order_count from public.orders;
    select last_number into counter_before from public.order_number_counter where singleton;
    select items into cart_before from public.carts where user_id='user-structure';
    for invalid in select value from jsonb_array_elements(jsonb_build_array(
      '[{"_id":"v1","price":3,"countInStock":2},null]'::jsonb,
      '[[]]'::jsonb,
      '[{"_id":1,"price":3,"countInStock":2}]'::jsonb,
      '[{"_id":" v1","price":3,"countInStock":2}]'::jsonb,
      '[{"_id":"v1","weight":{},"price":3,"countInStock":2}]'::jsonb,
      '[{"_id":"v1","price":3,"countInStock":2},{"_id":"v1","price":5,"countInStock":2}]'::jsonb,
      '[{"_id":"bad-structure-variation-2","price":3,"countInStock":2},{"price":5,"countInStock":2}]'::jsonb,
      jsonb_build_array(jsonb_build_object('_id', repeat('x', 256), 'price', 3, 'countInStock', 2))
    )) loop
      update public.products set variations=invalid where id='bad-structure';
      begin
        perform public.create_order_with_confirmed_total('user-structure',
          '[{"product":"aaa-good","quantity":1},{"product":"bad-structure","variationId":"v1","quantity":1}]',
          address, null, 'malformed-structure', 12000);
        raise exception 'formats malformés acceptés: %', invalid;
      exception when sqlstate '22023' then
        if sqlerrm <> 'PRODUCT_VARIATION_INVALID' then raise; end if;
      end;
      if (select count(*) from public.orders) <> order_count
         or (select last_number from public.order_number_counter where singleton) <> counter_before
         or (select count_in_stock from public.products where id='aaa-good') <> 5
         or (select variations from public.products where id='bad-structure') is distinct from invalid
         or (select items from public.carts where user_id='user-structure') is distinct from cart_before then
        raise exception 'écriture partielle après formats malformés';
      end if;
    end loop;
  end $$;
`);

await db.exec(`
do $$
declare
  address jsonb := '{"street":"12 rue du Marché","city":"Tunis","postalCode":"1000","country":"Tunisie","phone":"20123456"}';
  original_items jsonb := '[{"product":"plain","quantity":1},{"product":"var","variationId":"var-variation-1","quantity":2}]';
  items jsonb := '[{"product":"other","quantity":1}]';
  result jsonb;
  order_count integer;
  stock_before integer;
  coupon_before integer;
  counter_before integer;
  cart_before jsonb;
  cart_version_before bigint;
begin
  if has_function_privilege('service_role', 'public.create_order_before_shipping_guard_20261230(text,jsonb,jsonb,text,text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.create_order_before_shipping_guard_20261230(text,jsonb,jsonb,text,text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.create_order_with_confirmed_total(text,jsonb,jsonb,text,text,bigint)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.create_order_with_confirmed_total(text,jsonb,jsonb,text,text,bigint)', 'EXECUTE') then
    raise exception 'droits RPC incorrects';
  end if;
  select count(*) into order_count from public.orders;
  select count_in_stock into stock_before from public.products where id='other';
  select used_count into coupon_before from public.coupons where code='TEST10';
  select last_number into counter_before from public.order_number_counter where singleton;
  select c.items, c.version into cart_before, cart_version_before from public.carts c where c.user_id='user-test';

  delete from public.store_settings where id='default';
  -- Même sans réglages, une ancienne réponse perdue peut être retrouvée.
  result := public.create_order_with_confirmed_total('user-test', original_items, address, null, 'test-key', null);
  if result->>'was_replayed' <> 'true' or (result->>'order_number')::integer <> 1 then raise exception 'reprise historique impossible'; end if;
  begin
    perform public.create_order_with_confirmed_total('user-test', items, address, 'TEST10', 'missing-settings', 8000);
    raise exception 'commande avec réglages absents acceptée';
  exception when sqlstate '55000' then
    if sqlerrm <> 'SHIPPING_SETTINGS_UNAVAILABLE' then raise; end if;
  end;
  insert into public.store_settings(id, standard_shipping_cost, free_shipping_threshold, express_shipping_cost) values ('default', -1, 25, null);
  begin
    perform public.create_order('user-test', items, address, null, 'negative-settings');
    raise exception 'tarif négatif accepté';
  exception when sqlstate '55000' then
    if sqlerrm <> 'SHIPPING_SETTINGS_UNAVAILABLE' then raise; end if;
  end;
  update public.store_settings set standard_shipping_cost='NaN'::numeric;
  begin
    perform public.create_order('user-test', items, address, null, 'nan-settings');
    raise exception 'tarif NaN accepté';
  exception when sqlstate '55000' then
    if sqlerrm <> 'SHIPPING_SETTINGS_UNAVAILABLE' then raise; end if;
  end;
  update public.store_settings set standard_shipping_cost=5, free_shipping_threshold=-1;
  begin
    perform public.create_order('user-test', items, address, null, 'negative-threshold');
    raise exception 'seuil négatif accepté';
  exception when sqlstate '55000' then
    if sqlerrm <> 'SHIPPING_SETTINGS_UNAVAILABLE' then raise; end if;
  end;
  update public.store_settings set standard_shipping_cost=5, free_shipping_threshold=25;
  begin
    perform public.create_order_with_confirmed_total('user-test', items, address, null, 'wrong-total', 7999);
    raise exception 'total modifié accepté';
  exception when sqlstate '22023' then
    if sqlerrm <> 'ORDER_TOTAL_CHANGED' then raise; end if;
  end;
  begin
    perform public.create_order_with_confirmed_total('user-test', items, address, 'TEST10', 'missing-confirmation', null);
    raise exception 'total non confirmé accepté';
  exception when sqlstate '22023' then
    if sqlerrm <> 'ORDER_TOTAL_CONFIRMATION_REQUIRED' then raise; end if;
  end;
  if (select count(*) from public.orders) <> order_count
     or (select count_in_stock from public.products where id='other') <> stock_before
     or (select used_count from public.coupons where code='TEST10') <> coupon_before
     or (select last_number from public.order_number_counter where singleton) <> counter_before
     or (select c.items from public.carts c where c.user_id='user-test') is distinct from cart_before
     or (select c.version from public.carts c where c.user_id='user-test') is distinct from cart_version_before then
    raise exception 'échec du rollback total, stock, coupon, panier ou numéro';
  end if;
  result := public.create_order_with_confirmed_total('user-test', items, address, null, 'valid-quote', 8000);
  if (result->>'total')::numeric <> 8 or result->>'was_replayed' <> 'false'
     or (select count_in_stock from public.products where id='other') <> stock_before - 1 then
    raise exception 'commande au total confirmé incorrecte';
  end if;
  delete from public.store_settings where id='default';
  result := public.create_order_with_confirmed_total('user-test', items, address, null, 'valid-quote', 1);
  if result->>'was_replayed' <> 'true' or (result->>'total')::numeric <> 8
     or (select count_in_stock from public.products where id='other') <> stock_before - 1 then
    raise exception 'reprise idempotente affectée par un changement de total';
  end if;
  begin
    perform public.create_order_with_confirmed_total('user-test', '[{"product":"other","quantity":2}]', address, null, 'valid-quote', null);
    raise exception 'conflit idempotent accepté';
  exception when sqlstate '22023' then
    if sqlerrm <> 'ORDER_IDEMPOTENCY_CONFLICT' then raise; end if;
  end;
end $$;
`);

// Le retour arrière est volontairement partiel : l'ancien backend peut encore
// appeler create_order, mais sans confirmation du total ; la garde doit rester
// active et empêcher les replis 5/25 du corps privé. Aucune donnée réelle.
await db.exec("insert into public.store_settings(id, standard_shipping_cost, free_shipping_threshold, express_shipping_cost) values ('default', 6.125, 30.250, null)");
const rollback = await readFile(new URL('../rollbacks/202612300003_shipping_configuration_guard.sql', import.meta.url), 'utf8');
await db.exec(rollback);
const rollbackResult = await db.query(`select
  to_regprocedure('public.create_order(text,jsonb,jsonb,text,text)') is not null as guarded_rpc_available,
  to_regprocedure('public.create_order_with_confirmed_total(text,jsonb,jsonb,text,text,bigint)') is null as quote_rpc_removed,
  (select express_shipping_cost is null from public.store_settings where id='default') as express_still_unknown,
  has_function_privilege('service_role', 'public.create_order(text,jsonb,jsonb,text,text)', 'EXECUTE') as guard_executable,
  has_function_privilege('service_role', 'public.create_order_before_shipping_guard_20261230(text,jsonb,jsonb,text,text)', 'EXECUTE') as private_executable,
  has_function_privilege('authenticated', 'public.create_order(text,jsonb,jsonb,text,text)', 'EXECUTE') as client_executable`);
const state = rollbackResult.rows[0];
if (!state.guarded_rpc_available || !state.quote_rpc_removed || !state.express_still_unknown || !state.guard_executable || state.private_executable || state.client_executable) {
  throw new Error('Retour arrière partiel SQL ou droits incorrects');
}
await db.exec(`
do $$
declare
  address jsonb := '{"street":"12 rue du Marché","city":"Tunis","postalCode":"1000","country":"Tunisie","phone":"20123456"}';
  items jsonb := '[{"product":"other","quantity":1}]';
  result jsonb;
  count_before integer;
  stock_before integer;
begin
  select count(*) into count_before from public.orders;
  select count_in_stock into stock_before from public.products where id='other';
  delete from public.store_settings where id='default';
  begin
    perform public.create_order('user-test', items, address, null, 'rollback-missing');
    raise exception 'le retour arrière accepte des réglages absents';
  exception when sqlstate '55000' then
    if sqlerrm <> 'SHIPPING_SETTINGS_UNAVAILABLE' then raise; end if;
  end;
  insert into public.store_settings(id, standard_shipping_cost, free_shipping_threshold, express_shipping_cost) values ('default', null, 30.250, null);
  begin
    perform public.create_order('user-test', items, address, null, 'rollback-null-cost');
    raise exception 'le retour arrière accepte un tarif absent';
  exception when sqlstate '55000' then
    if sqlerrm <> 'SHIPPING_SETTINGS_UNAVAILABLE' then raise; end if;
  end;
  update public.store_settings set standard_shipping_cost=6.125, free_shipping_threshold=null;
  begin
    perform public.create_order('user-test', items, address, null, 'rollback-null-threshold');
    raise exception 'le retour arrière accepte un seuil absent';
  exception when sqlstate '55000' then
    if sqlerrm <> 'SHIPPING_SETTINGS_UNAVAILABLE' then raise; end if;
  end;
  if (select count(*) from public.orders) <> count_before
     or (select count_in_stock from public.products where id='other') <> stock_before then
    raise exception 'le retour arrière a modifié une commande ou le stock à tort';
  end if;
  update public.store_settings set free_shipping_threshold=30.250;
  begin
    perform public.create_order('user-hidden', '[{"product":"bad-variant","variationId":"bad-variant-variation-1","quantity":1}]', address, null, 'rollback-bad-price');
    raise exception 'le retour arrière accepte un prix de format négatif';
  exception when sqlstate '22023' then
    if sqlerrm <> 'PRODUCT_PRICE_UNAVAILABLE' then raise; end if;
  end;
  if (select (variations->0->>'countInStock')::integer from public.products where id='bad-variant') <> 2 then
    raise exception 'le retour arrière a modifié un stock avec un prix invalide';
  end if;
  result := public.create_order('user-test', items, address, null, 'rollback-configured');
  if (result->>'shipping_cost')::numeric <> 6.125 or (result->>'total')::numeric <> 9.125 then
    raise exception 'le retour arrière n’utilise pas les tarifs explicitement enregistrés : %', result;
  end if;
  delete from public.store_settings where id='default';
  result := public.create_order('user-test', items, address, null, 'rollback-configured');
  if result->>'was_replayed' <> 'true' or (result->>'total')::numeric <> 9.125 then
    raise exception 'reprise idempotente après retour arrière impossible';
  end if;
end $$;
`);
// Exercer aussi la garde avec le rôle réellement autorisé, pas seulement comme
// propriétaire superutilisateur de la base PGlite.
await db.exec(`
set role service_role;
do $$ begin
  begin
    perform public.create_order('user-test', '[{"product":"other","quantity":1}]',
      '{"street":"test","city":"Tunis","postalCode":"1000","country":"Tunisie","phone":"20123456"}', null, 'rollback-service-role');
    raise exception 'le rôle service a contourné la garde';
  exception when sqlstate '55000' then
    if sqlerrm <> 'SHIPPING_SETTINGS_UNAVAILABLE' then raise; end if;
  end;
end $$;
reset role;
`);
await db.exec(shippingGuard);
await db.exec(shippingGuard); // Une réapplication ne doit pas exposer le corps privé.
const reinstalled = await db.query(`select
  to_regprocedure('public.create_order_with_confirmed_total(text,jsonb,jsonb,text,text,bigint)') is not null as confirmation_restored,
  has_function_privilege('service_role', 'public.create_order_before_shipping_guard_20261230(text,jsonb,jsonb,text,text)', 'EXECUTE') as private_executable`);
if (!reinstalled.rows[0].confirmation_restored || reinstalled.rows[0].private_executable) throw new Error('Réinstallation SQL incorrecte');
await db.exec(`
do $$ begin
  begin
    perform public.create_order_with_confirmed_total('user-test', '[{"product":"other","quantity":1}]',
      '{"street":"test","city":"Tunis","postalCode":"1000","country":"Tunisie","phone":"20123456"}', null, 'reinstalled-missing', 8000);
    raise exception 'la réinstallation accepte des réglages absents';
  exception when sqlstate '55000' then
    if sqlerrm <> 'SHIPPING_SETTINGS_UNAVAILABLE' then raise; end if;
  end;
end $$;
`);
console.log('Migration PostgreSQL : totaux, tarifs explicites, confirmation, droits, reprise, retour arrière partiel sûr et réinstallation vérifiés.');
await db.close();
