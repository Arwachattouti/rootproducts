-- Catalogue public : recherche, filtres et pagination sur tout le catalogue.
-- Migration additive : aucune modification des produits, prix, stocks ou données
-- historiques. Les fonctions sont réservées au rôle serveur ; l'API valide
-- également les paramètres et ne retourne jamais les produits de démonstration.

-- Aligner trim et longueur sur les règles JavaScript utilisées par le panier.
create or replace function public.catalog_trim_v1(value text)
returns text
language sql
immutable
strict
set search_path = pg_catalog
as $$
  select btrim(value, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');
$$;

create or replace function public.catalog_id_length_v1(value text)
returns integer
language sql
immutable
strict
set search_path = pg_catalog
as $$
  select coalesce(sum(case when ascii(substr(value, position, 1)) > 65535 then 2 else 1 end), 0)::integer
  from generate_series(1, char_length(value)) as position;
$$;

create or replace function public.catalog_money_v1(value jsonb)
returns numeric
language plpgsql
immutable
strict
set search_path = pg_catalog
as $$
declare
  text_value text;
  amount numeric;
begin
  if jsonb_typeof(value) = 'number' then
    amount := value::text::numeric;
    if amount < 0 or amount > 999999999.999 or amount <> trunc(amount, 3) then
      return null;
    end if;
    return amount;
  elsif jsonb_typeof(value) = 'string' then
    text_value := public.catalog_trim_v1(value #>> '{}');
    if text_value !~ '^[0-9]{1,9}([.][0-9]{1,3})?$' then return null; end if;
    return text_value::numeric;
  end if;
  return null;
exception when invalid_text_representation or numeric_value_out_of_range then
  return null;
end;
$$;

create or replace function public.catalog_stock_v1(value jsonb)
returns integer
language plpgsql
immutable
strict
set search_path = pg_catalog
as $$
declare
  text_value text;
  amount numeric;
begin
  if jsonb_typeof(value) = 'number' then
    amount := value::text::numeric;
  elsif jsonb_typeof(value) = 'string' then
    text_value := public.catalog_trim_v1(value #>> '{}');
    if text_value !~ '^[0-9]+$' then return null; end if;
    -- Éviter une conversion numérique démesurée, même pour une entrée corrompue.
    text_value := regexp_replace(text_value, '^0+', '');
    if text_value = '' then return 0; end if;
    if length(text_value) > 10 then return null; end if;
    amount := text_value::numeric;
  else
    return null;
  end if;
  if amount < 0 or amount > 2147483647 or amount <> trunc(amount) then return null; end if;
  return amount::integer;
exception when invalid_text_representation or numeric_value_out_of_range then
  return null;
end;
$$;

create or replace function public.catalog_products_v1(
  p_search text default null,
  p_categories text[] default null,
  p_in_stock boolean default false,
  p_discounted boolean default false,
  p_max_price numeric default null,
  p_sort text default 'default',
  p_page integer default 1,
  p_limit integer default 20
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = pg_catalog, public
as $$
begin
  if p_page is null or p_page < 1 or p_page > 1000000
     or p_limit is null or p_limit < 1 or p_limit > 100
     or p_sort is null or p_sort not in ('default', 'name', 'price-asc', 'price-desc')
     or p_in_stock is null or p_discounted is null
     or (p_search is not null and length(p_search) > 200)
     or (p_categories is not null and cardinality(p_categories) > 10)
     or (p_categories is not null and exists (
       select 1 from unnest(p_categories) as category
       where category is null or btrim(category) = '' or length(category) > 100
     ))
     or (p_max_price is not null and (
       p_max_price < 0 or p_max_price > 999999999.999 or p_max_price <> trunc(p_max_price, 3)
     )) then
    raise exception using errcode = '22023', message = 'CATALOG_FILTER_INVALID';
  end if;

  return (
    with inspected as (
      select p.id, p.name, p.category, p.created_at, to_jsonb(p) as product,
        case when jsonb_typeof(p.variations) is distinct from 'array' or not variants.valid then null
             when variants.total = 0 then public.catalog_money_v1(to_jsonb(p.price))
             when variants.prices_valid = variants.total then variants.minimum_price
             else null end as minimum_price,
        case when jsonb_typeof(p.variations) is distinct from 'array' or not variants.valid then null
             when variants.total = 0 then public.catalog_money_v1(to_jsonb(p.price))
             when variants.prices_valid = variants.total then variants.maximum_price
             else null end as maximum_price,
        case when jsonb_typeof(p.variations) is distinct from 'array' or not variants.valid then false
             when variants.total = 0 then coalesce(public.catalog_stock_v1(to_jsonb(p.count_in_stock)) > 0, false)
             else coalesce(variants.any_available, false) end as available,
        case when jsonb_typeof(p.variations) is distinct from 'array' or not variants.valid then false
             when variants.total = 0 then coalesce(
               public.catalog_money_v1(to_jsonb(p.original_price)) > public.catalog_money_v1(to_jsonb(p.price)), false
             )
             when variants.prices_valid = variants.total then coalesce(variants.any_discount, false)
             else false end as discounted
      from public.products p
      cross join lateral (
        select count(*) as total,
          coalesce(bool_and(detail.valid), true)
            and count(*) = count(distinct detail.variation_id) as valid,
          count(detail.price) as prices_valid,
          min(detail.price) as minimum_price,
          max(detail.price) as maximum_price,
          bool_or(detail.stock > 0) as any_available,
          bool_or(detail.original_price > detail.price) as any_discount
        from (
          select
            jsonb_typeof(entry.value) = 'object'
              and (entry.value->'_id' is null or jsonb_typeof(entry.value->'_id') in ('string', 'null'))
              and coalesce(entry.value->>'_id', '') = public.catalog_trim_v1(coalesce(entry.value->>'_id', ''))
              and (entry.value->'weight' is null or jsonb_typeof(entry.value->'weight') in ('string', 'null'))
              and public.catalog_id_length_v1(coalesce(nullif(entry.value->>'_id', ''), p.id || '-variation-' || entry.ordinality::text)) <= 255
              as valid,
            coalesce(nullif(entry.value->>'_id', ''), p.id || '-variation-' || entry.ordinality::text) as variation_id,
            public.catalog_money_v1(coalesce(nullif(entry.value->'price', 'null'::jsonb), to_jsonb(p.price))) as price,
            public.catalog_money_v1(entry.value->'originalPrice') as original_price,
            public.catalog_stock_v1(entry.value->'countInStock') as stock
          from jsonb_array_elements(case when jsonb_typeof(p.variations) = 'array'
                                         then p.variations else '[]'::jsonb end)
               with ordinality as entry(value, ordinality)
        ) detail
      ) variants
      where p.is_demo = false
        and (p_search is null or btrim(p_search) = '' or
             strpos(lower(concat_ws(' ', p.name, p.description, p.category, p.brand)), lower(btrim(p_search))) > 0)
        and (p_categories is null or cardinality(p_categories) = 0 or p.category = any(p_categories))
    ), prefiltered as (
      select * from inspected
      where (not p_in_stock or available) and (not p_discounted or discounted)
    ), matched as (
      select * from prefiltered
      -- Un prix inconnu reste visible sans filtre ; il ne satisfait jamais un filtre actif.
      where p_max_price is null or minimum_price <= p_max_price
    ), ranked as (
      select product, row_number() over (order by
        case when p_sort = 'name' then lower(name) end asc,
        case when p_sort = 'price-asc' then minimum_price end asc nulls last,
        case when p_sort = 'price-desc' then minimum_price end desc nulls last,
        case when p_sort = 'default' then created_at end desc,
        lower(name) asc, id asc
      ) as row_index
      from matched
    ), page as (
      select product, row_index from ranked
      where row_index > ((p_page - 1)::bigint * p_limit)
        and row_index <= (p_page::bigint * p_limit)
    )
    select jsonb_build_object(
      'products', coalesce((select jsonb_agg(product order by row_index) from page), '[]'::jsonb),
      'total', (select count(*) from matched),
      -- La borne ne rétrécit pas lorsque le curseur est déjà actif.
      'max_price', (select max(maximum_price) from prefiltered)
    )
  );
end;
$$;

revoke all on function public.catalog_trim_v1(text) from public, anon, authenticated;
revoke all on function public.catalog_id_length_v1(text) from public, anon, authenticated;
revoke all on function public.catalog_money_v1(jsonb) from public, anon, authenticated;
revoke all on function public.catalog_stock_v1(jsonb) from public, anon, authenticated;
revoke all on function public.catalog_products_v1(text, text[], boolean, boolean, numeric, text, integer, integer) from public, anon, authenticated;
grant execute on function public.catalog_trim_v1(text) to service_role;
grant execute on function public.catalog_id_length_v1(text) to service_role;
grant execute on function public.catalog_money_v1(jsonb) to service_role;
grant execute on function public.catalog_stock_v1(jsonb) to service_role;
grant execute on function public.catalog_products_v1(text, text[], boolean, boolean, numeric, text, integer, integer) to service_role;
notify pgrst, 'reload schema';
