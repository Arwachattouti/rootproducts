-- Checkout atomique : total de livraison, coordonnées et reprise sans doublon.
-- Aucune commande ni donnée de démonstration existante n'est supprimée.
alter table public.orders
  add column if not exists shipping_cost numeric(12,3) not null default 0
  check (shipping_cost >= 0);

-- Toute écriture, y compris le retrait effectué pendant le checkout, avance
-- cette version. Le serveur peut ainsi réessayer les mises à jour du panier
-- sans écraser une modification concurrente d'un autre onglet.
alter table public.carts
  add column if not exists version bigint not null default 0;

create or replace function public.bump_cart_version()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;

drop trigger if exists bump_cart_version on public.carts;
create trigger bump_cart_version before update on public.carts
  for each row execute function public.bump_cart_version();
revoke all on function public.bump_cart_version() from public, anon, authenticated;
grant execute on function public.bump_cart_version() to service_role;

create or replace function public.create_order(
  p_user_id text,
  p_items jsonb,
  p_shipping_address jsonb,
  p_coupon_code text default null,
  p_idempotency_key text default null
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
  shipping_cost numeric(12,3) := 0;
  standard_cost numeric(12,3);
  free_threshold numeric(12,3);
  coupon_row public.coupons%rowtype;
  order_items jsonb := '[]'::jsonb;
  requested_items jsonb;
  existing_items jsonb;
  saved_order public.orders%rowtype;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'ORDER_ITEMS_REQUIRED';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception using errcode = '22023', message = 'ORDER_ITEMS_REQUIRED';
  end if;

  -- Sérialiser les commandes d'un même compte AVANT de tester la clé : deux
  -- requêtes simultanées avec la même clé voient alors la même commande.
  perform 1 from public.app_users where id = p_user_id and is_active = true for update;
  if not found then raise exception using errcode = '23503', message = 'ORDER_USER_NOT_FOUND'; end if;

  if p_idempotency_key is not null then
    select * into existing_order from public.orders
      where user_id = p_user_id and idempotency_key = p_idempotency_key;
    if found then
      -- Ne jamais attribuer silencieusement une ancienne commande à un panier
      -- ou à une adresse modifiés après une réponse réseau incertaine.
      select coalesce(jsonb_agg(jsonb_build_object(
        'product', value->>'product',
        'quantity', (value->>'quantity')::integer,
        'variationId', nullif(value->>'variationId', '')
      ) order by value->>'product', coalesce(value->>'variationId', ''), (value->>'quantity')::integer), '[]'::jsonb)
        into requested_items from jsonb_array_elements(p_items);
      select coalesce(jsonb_agg(jsonb_build_object(
        'product', value->>'product',
        'quantity', (value->>'quantity')::integer,
        'variationId', nullif(value->>'variationId', '')
      ) order by value->>'product', coalesce(value->>'variationId', ''), (value->>'quantity')::integer), '[]'::jsonb)
        into existing_items from jsonb_array_elements(existing_order.items);
      if requested_items is distinct from existing_items
         or existing_order.shipping_address is distinct from p_shipping_address
         or coalesce(existing_order.coupon_code, '') <> coalesce(upper(nullif(trim(p_coupon_code), '')), '') then
        raise exception using errcode = '22023', message = 'ORDER_IDEMPOTENCY_CONFLICT';
      end if;
      return to_jsonb(existing_order) || jsonb_build_object('was_replayed', true);
    end if;
  end if;

  -- Un ordre stable des verrous évite les inversions entre deux paniers.
  for item in select value from jsonb_array_elements(p_items)
              order by value->>'product', coalesce(value->>'variationId', '') loop
    qty := (item->>'quantity')::integer;
    if qty is null or qty < 1 or qty > 1000 then
      raise exception using errcode = '22023', message = 'INVALID_QUANTITY';
    end if;
    select * into product_row from public.products where id = item->>'product' and is_demo = false for update;
    if not found then raise exception using errcode = '23503', message = 'PRODUCT_NOT_FOUND'; end if;

    variation_index := null;
    variation := null;
    if nullif(item->>'variationId', '') is not null then
      select (entry.ordinality - 1)::integer, entry.value
        into variation_index, variation
        from jsonb_array_elements(product_row.variations) with ordinality as entry(value, ordinality)
       where coalesce(nullif(entry.value->>'_id', ''), product_row.id || '-variation-' || entry.ordinality::text) = item->>'variationId'
       limit 1;
      if variation is null then raise exception using errcode = '22023', message = 'PRODUCT_VARIATION_NOT_FOUND'; end if;
      stock := coalesce((variation->>'countInStock')::integer, 0);
      item_price := coalesce((variation->>'price')::numeric, product_row.price);
    else
      if jsonb_array_length(product_row.variations) > 0 then
        raise exception using errcode = '22023', message = 'PRODUCT_VARIATION_REQUIRED';
      end if;
      stock := product_row.count_in_stock;
      item_price := product_row.price;
    end if;
    if qty > stock then raise exception using errcode = '22023', message = 'INSUFFICIENT_STOCK'; end if;

    if variation_index is null then
      update public.products set count_in_stock = count_in_stock - qty where id = product_row.id;
    else
      update public.products
         set variations = jsonb_set(variations, array[variation_index::text, 'countInStock'], to_jsonb(stock - qty), false)
       where id = product_row.id;
    end if;
    subtotal := subtotal + item_price * qty;
    order_items := order_items || jsonb_build_array(jsonb_build_object(
      'product', product_row.id,
      'name', product_row.name,
      'quantity', qty,
      'price', item_price,
      -- Cette ancienne URL Cloudinary est cassée. La photo d'origine reste en
      -- base pour qu'un administrateur puisse la remplacer sans perte de données.
      'image', case when product_row.images->>0 = 'https://res.cloudinary.com/dxk2lvcjy/image/upload/v1772568461/images/eicl84j3ai6mce0racfz.jpg'
                    then '' else coalesce(product_row.images->>0, '') end,
      'variationId', nullif(item->>'variationId', ''),
      'variationWeight', variation->>'weight'
    ));
  end loop;

  if nullif(trim(p_coupon_code), '') is not null then
    select * into coupon_row from public.coupons
     where code = upper(trim(p_coupon_code)) and is_active = true and is_demo = false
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

  select standard_shipping_cost, free_shipping_threshold into standard_cost, free_threshold
    from public.store_settings where id = 'default';
  standard_cost := coalesce(standard_cost, 5);
  free_threshold := coalesce(free_threshold, 25);
  if subtotal - discount > 0 and subtotal - discount < free_threshold then
    shipping_cost := standard_cost;
  end if;

  insert into public.orders(user_id, items, shipping_address, total, shipping_cost, discount_applied, coupon_code, idempotency_key, customer_phone)
  values (p_user_id, order_items, p_shipping_address, greatest(0, subtotal - discount) + shipping_cost, shipping_cost, discount,
          upper(nullif(trim(p_coupon_code), '')), p_idempotency_key,
          coalesce(nullif(trim(p_shipping_address->>'phone'), ''), (select phone from public.app_users where id = p_user_id)))
  returning * into saved_order;

  -- Retirer uniquement les lignes effectivement commandées et inchangées :
  -- un article ajouté ou modifié dans un autre onglet reste dans le panier.
  update public.carts as cart
     set items = coalesce((
       select jsonb_agg(line.value order by line.ordinality)
         from jsonb_array_elements(cart.items) with ordinality as line(value, ordinality)
        where not exists (
          select 1 from jsonb_array_elements(p_items) as ordered(value)
           where ordered.value->>'product' = line.value->>'product'
             and coalesce(ordered.value->>'variationId', '') = coalesce(line.value->>'variationId', '')
             and (ordered.value->>'quantity')::integer = (line.value->>'quantity')::integer
        )
     ), '[]'::jsonb)
   where cart.user_id = p_user_id;

  return to_jsonb(saved_order) || jsonb_build_object('was_replayed', false);
end;
$$;

revoke all on function public.create_order(text,jsonb,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.create_order(text,jsonb,jsonb,text,text) to service_role;

-- Certaines installations ne disposent pas encore de la RPC d'annulation.
-- Restaurer le stock dans la même transaction, sans toucher aux démos.
create or replace function public.cancel_order(p_order_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  order_row public.orders%rowtype;
  item jsonb;
  product_row public.products%rowtype;
  variation_index integer;
  variation jsonb;
  current_stock integer;
begin
  select * into order_row from public.orders where id = p_order_id for update;
  if not found then raise exception using errcode = '23503', message = 'ORDER_NOT_FOUND'; end if;
  if order_row.is_demo then raise exception using errcode = '22023', message = 'DEMO_ORDER'; end if;
  if order_row.status = 'cancelled' then return to_jsonb(order_row); end if;
  if order_row.status not in ('pending', 'confirmed') then
    raise exception using errcode = '22023', message = 'ORDER_NOT_CANCELLABLE';
  end if;

  for item in select value from jsonb_array_elements(order_row.items)
              order by value->>'product', coalesce(value->>'variationId', '') loop
    select * into product_row from public.products where id = item->>'product' for update;
    -- Un produit supprimé ne possède plus de stock à restituer.
    if not found then continue; end if;
    if nullif(item->>'variationId', '') is null then
      update public.products
         set count_in_stock = count_in_stock + (item->>'quantity')::integer
       where id = product_row.id;
    else
      variation_index := null;
      variation := null;
      select (entry.ordinality - 1)::integer, entry.value
        into variation_index, variation
        from jsonb_array_elements(product_row.variations) with ordinality as entry(value, ordinality)
       where coalesce(nullif(entry.value->>'_id', ''), product_row.id || '-variation-' || entry.ordinality::text) = item->>'variationId'
       limit 1;
      -- Ne jamais créditer par erreur le stock principal ou un autre format.
      if variation is null or (nullif(item->>'variationWeight', '') is not null
          and item->>'variationWeight' is distinct from variation->>'weight') then
        raise exception using errcode = '22023', message = 'CANCEL_VARIATION_UNAVAILABLE';
      end if;
      current_stock := coalesce((variation->>'countInStock')::integer, 0);
      update public.products
         set variations = jsonb_set(variations, array[variation_index::text, 'countInStock'],
                                    to_jsonb(current_stock + (item->>'quantity')::integer), true)
       where id = product_row.id;
    end if;
  end loop;

  if nullif(order_row.coupon_code, '') is not null then
    update public.coupons set used_count = greatest(used_count - 1, 0)
     where code = order_row.coupon_code and used_count > 0;
  end if;
  update public.orders set status = 'cancelled' where id = p_order_id returning * into order_row;
  return to_jsonb(order_row);
end;
$$;

revoke all on function public.cancel_order(text) from public, anon, authenticated;
grant execute on function public.cancel_order(text) to service_role;
