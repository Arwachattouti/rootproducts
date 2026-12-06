-- B-05 (audit Phase 1) : restock atomique à l'annulation d'une commande.
-- Contexte : create_order décrémente le stock (produit ou variante) et
-- incrémente used_count du coupon ; l'annulation ne restituait rien.
-- Idempotent : une commande déjà 'cancelled' ne peut pas être traitée deux fois.

create or replace function public.cancel_order(p_order_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  order_row public.orders%rowtype;
  item jsonb;
  variation_index integer;
  current_stock integer;
begin
  select * into order_row from public.orders where id = p_order_id for update;
  if not found then
    raise exception using errcode = '23503', message = 'ORDER_NOT_FOUND';
  end if;
  if order_row.status = 'cancelled' then
    return to_jsonb(order_row); -- déjà annulée : aucun double restock
  end if;
  if order_row.status in ('shipped', 'delivered') then
    raise exception using errcode = '22023', message = 'ORDER_NOT_CANCELLABLE';
  end if;

  for item in select value from jsonb_array_elements(order_row.items) loop
    perform 1 from public.products where id = item->>'product' for update;
    if not found then continue; end if;

    variation_index := null;
    if nullif(item->>'variationId', '') is not null then
      select (entry.ordinality - 1)::integer, coalesce((entry.value->>'countInStock')::integer, 0)
        into variation_index, current_stock
        from jsonb_array_elements(
          (select variations from public.products where id = item->>'product')
        ) with ordinality as entry(value, ordinality)
       where coalesce(entry.value->>'_id', (item->>'product') || '-variation-' || entry.ordinality::text) = item->>'variationId'
       limit 1;
    end if;

    if variation_index is null then
      update public.products
         set count_in_stock = count_in_stock + (item->>'quantity')::integer
       where id = item->>'product';
    else
      update public.products
         set variations = jsonb_set(
               variations,
               array[variation_index::text, 'countInStock'],
               to_jsonb(current_stock + (item->>'quantity')::integer),
               false
             )
       where id = item->>'product';
    end if;
  end loop;

  if nullif(order_row.coupon_code, '') is not null then
    update public.coupons
       set used_count = greatest(used_count - 1, 0)
     where code = order_row.coupon_code and used_count > 0;
  end if;

  update public.orders set status = 'cancelled' where id = p_order_id returning * into order_row;
  return to_jsonb(order_row);
end;
$$;

revoke all on function public.cancel_order(text) from public, anon, authenticated;
grant execute on function public.cancel_order(text) to service_role;

-- Rollback :
-- drop function if exists public.cancel_order(text);
