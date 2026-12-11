-- =====================================================================
--  Destinataire, gouvernorat et frais de livraison réels sur la commande
--
--  Constat (audit du 6 décembre 2026) :
--   * le tunnel demandait un téléphone et un nom, mais ne les envoyait pas ;
--     `create_order` remplissait `customer_phone` depuis le compte, or
--     l'inscription ne collecte aucun téléphone → 1 commande sur 4 sans
--     numéro joignable, pour un paiement à la livraison.
--   * `total` valait `sous-total − remise` : les frais de livraison affichés
--     au client (5 DT, 10 DT en express) n'étaient JAMAIS enregistrés.
--     Vérifié en base : 4 commandes sur 4 dont le total égale exactement la
--     somme des articles.
--
--  Cette migration est additive (trois colonnes nullables / à défaut) et
--  remplace `create_order` en conservant l'ancien comportement quand les
--  nouveaux paramètres sont absents (compatibilité des appels existants).
--
--  ---------------------------------------------------------------------
--  RETOUR ARRIÈRE (à exécuter en cas de problème, dans cet ordre) :
--
--    begin;
--      -- 1. restaurer l'ancienne fonction (5 paramètres)
--      drop function if exists public.create_order(text,jsonb,jsonb,text,text,text,text,text);
--      -- (rejouer le corps de 202611280002_product_identifiers_and_checkout.sql)
--      alter table public.orders drop column if exists customer_name;
--      alter table public.orders drop column if exists shipping_method;
--      alter table public.orders drop column if exists shipping_cost;
--    commit;
--
--  Aucune donnée existante n'est modifiée ni supprimée : les commandes déjà
--  passées gardent leur total d'origine (shipping_cost = 0).
--  ---------------------------------------------------------------------
-- =====================================================================

alter table public.orders add column if not exists customer_name text;
alter table public.orders add column if not exists shipping_cost numeric(12,3) not null default 0;
alter table public.orders
  add column if not exists shipping_method text not null default 'standard';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'orders_shipping_method_check'
  ) then
    alter table public.orders
      add constraint orders_shipping_method_check
      check (shipping_method in ('standard', 'express'));
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'orders_shipping_cost_check'
  ) then
    alter table public.orders
      add constraint orders_shipping_cost_check
      check (shipping_cost >= 0);
  end if;
end $$;

-- L'ancienne signature (5 paramètres) est remplacée : PostgREST résout les
-- fonctions par nom de paramètre, une surcharge ferait échouer l'appel.
drop function if exists public.create_order(text, jsonb, jsonb, text, text);

create or replace function public.create_order(
  p_user_id text,
  p_items jsonb,
  p_shipping_address jsonb,
  p_coupon_code text default null,
  p_idempotency_key text default null,
  p_customer_name text default null,
  p_customer_phone text default null,
  p_shipping_method text default 'standard'
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_order public.orders%rowtype;
  item jsonb;
  product_row public.products%rowtype;
  variation jsonb;
  variation_index integer;
  stock integer;
  qty integer;
  item_price numeric(12,3);
  subtotal numeric(12,3) := 0;
  discount numeric(12,3) := 0;
  shipping numeric(12,3) := 0;
  amount_after_discount numeric(12,3);
  method text;
  settings_row public.store_settings%rowtype;
  coupon_row public.coupons%rowtype;
  order_items jsonb := '[]'::jsonb;
  saved_order public.orders%rowtype;
  resolved_name text;
  resolved_phone text;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception using errcode = '22023', message = 'ORDER_ITEMS_REQUIRED';
  end if;

  method := coalesce(nullif(trim(p_shipping_method), ''), 'standard');
  if method not in ('standard', 'express') then
    raise exception using errcode = '22023', message = 'INVALID_SHIPPING_METHOD';
  end if;

  if p_idempotency_key is not null then
    select * into existing_order from public.orders
      where user_id = p_user_id and idempotency_key = p_idempotency_key;
    if found then return to_jsonb(existing_order); end if;
  end if;

  perform 1 from public.app_users where id = p_user_id and is_active = true for share;
  if not found then raise exception using errcode = '23503', message = 'ORDER_USER_NOT_FOUND'; end if;

  for item in select value from jsonb_array_elements(p_items) loop
    qty := (item->>'quantity')::integer;
    if qty < 1 then raise exception using errcode = '22023', message = 'INVALID_QUANTITY'; end if;
    select * into product_row from public.products where id = item->>'product' for update;
    if not found then raise exception using errcode = '23503', message = 'PRODUCT_NOT_FOUND'; end if;

    variation_index := null;
    variation := null;
    if nullif(item->>'variationId','') is not null then
      select (entry.ordinality - 1)::integer, entry.value
        into variation_index, variation
        from jsonb_array_elements(product_row.variations) with ordinality as entry(value, ordinality)
       where coalesce(entry.value->>'_id', product_row.id || '-variation-' || entry.ordinality::text) = item->>'variationId'
       limit 1;
      if variation is null then raise exception using errcode = '22023', message = 'PRODUCT_VARIATION_NOT_FOUND'; end if;
      stock := coalesce((variation->>'countInStock')::integer,0);
      item_price := coalesce((variation->>'price')::numeric, product_row.price);
    else
      stock := product_row.count_in_stock;
      item_price := product_row.price;
    end if;
    if qty > stock then raise exception using errcode = '22023', message = 'INSUFFICIENT_STOCK'; end if;

    if variation_index is null then
      update public.products set count_in_stock = count_in_stock - qty where id = product_row.id;
    else
      update public.products
         set variations = jsonb_set(variations, array[variation_index::text,'countInStock'], to_jsonb(stock - qty), false)
       where id = product_row.id;
    end if;
    subtotal := subtotal + item_price * qty;
    order_items := order_items || jsonb_build_array(jsonb_build_object(
      'product', product_row.id,
      'name', product_row.name,
      'quantity', qty,
      'price', item_price,
      'image', coalesce(product_row.images->>0,''),
      'variationId', nullif(item->>'variationId','')
    ));
  end loop;

  if p_coupon_code is not null and p_coupon_code <> '' then
    select * into coupon_row from public.coupons
     where code = upper(p_coupon_code) and is_active = true
       and (expires_at is null or expires_at > now())
       and (max_uses is null or used_count < max_uses)
     for update;
    if not found then raise exception using errcode = '22023', message = 'INVALID_COUPON'; end if;
    if subtotal < coupon_row.min_order_value then raise exception using errcode = '22023', message = 'COUPON_MINIMUM_NOT_MET'; end if;
    if coupon_row.discount_type = 'percentage' then
      discount := round(subtotal * coupon_row.discount_value / 100, 3);
    else
      discount := coupon_row.discount_value;
    end if;
    discount := least(discount, subtotal);
    update public.coupons set used_count = used_count + 1 where id = coupon_row.id;
  end if;

  amount_after_discount := greatest(0, subtotal - discount);

  -- Frais de livraison : lus dans store_settings, exactement avec la même
  -- règle que le tunnel (computeShippingCost) et l'écran de l'administrateur.
  select * into settings_row from public.store_settings where id = 'default';
  if method = 'express' then
    shipping := coalesce(settings_row.express_shipping_cost, 10);
  elsif amount_after_discount > 0
        and amount_after_discount < coalesce(settings_row.free_shipping_threshold, 25) then
    shipping := coalesce(settings_row.standard_shipping_cost, 5);
  else
    shipping := 0;
  end if;
  shipping := greatest(0, shipping);

  -- Destinataire : valeur saisie au tunnel, sinon celle du compte.
  resolved_name := nullif(trim(coalesce(p_customer_name, '')), '');
  resolved_phone := nullif(trim(coalesce(p_customer_phone, '')), '');
  if resolved_name is null or resolved_phone is null then
    select nullif(trim(coalesce(first_name,'') || ' ' || coalesce(last_name,'')), ''), phone
      into resolved_name, resolved_phone
      from public.app_users where id = p_user_id;
  end if;

  insert into public.orders(
    user_id, items, shipping_address, total, discount_applied, coupon_code,
    idempotency_key, customer_phone, customer_name, shipping_cost, shipping_method
  )
  values (
    p_user_id, order_items, p_shipping_address, amount_after_discount + shipping,
    discount, nullif(upper(p_coupon_code), ''), p_idempotency_key,
    resolved_phone, resolved_name, shipping, method
  )
  returning * into saved_order;

  return to_jsonb(saved_order);
end;
$$;

revoke all on function public.create_order(text,jsonb,jsonb,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.create_order(text,jsonb,jsonb,text,text,text,text,text) to service_role;
