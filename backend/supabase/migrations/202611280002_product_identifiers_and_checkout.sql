alter table public.products add column if not exists slug text;
alter table public.products add column if not exists sku text;
create unique index if not exists products_slug_unique_idx on public.products(slug) where slug is not null;
create unique index if not exists products_sku_unique_idx on public.products(sku) where sku is not null;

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
  coupon_row public.coupons%rowtype;
  order_items jsonb := '[]'::jsonb;
  saved_order public.orders%rowtype;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception using errcode = '22023', message = 'ORDER_ITEMS_REQUIRED';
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

  insert into public.orders(user_id, items, shipping_address, total, discount_applied, coupon_code, idempotency_key, customer_phone)
  values (p_user_id, order_items, p_shipping_address, greatest(0, subtotal - discount), discount,
          nullif(upper(p_coupon_code),''), p_idempotency_key,
          (select phone from public.app_users where id = p_user_id))
  returning * into saved_order;
  return to_jsonb(saved_order);
end;
$$;

revoke all on function public.create_order(text,jsonb,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.create_order(text,jsonb,jsonb,text,text) to service_role;
