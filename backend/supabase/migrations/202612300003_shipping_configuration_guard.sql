-- Bloquer les nouvelles commandes si les tarifs standard ne sont pas
-- explicitement enregistrés et valides. Ne modifie aucune ligne historique.
-- Le corps transactionnel précédent est conservé derrière une fonction privée.
begin;

-- Ne pas inventer de montant pour une nouvelle configuration. Les montants
-- déjà enregistrés ne sont pas modifiés. L'express peut rester indéterminé :
-- cette colonne ne rend pas l'option disponible au paiement.
alter table public.store_settings
  alter column standard_shipping_cost drop default,
  alter column free_shipping_threshold drop default,
  alter column express_shipping_cost drop default,
  alter column express_shipping_cost drop not null,
  -- Une configuration neuve ne doit pas prétendre avoir choisi un prestataire
  -- ou activé des notifications/une newsletter. Les lignes existantes restent
  -- inchangées ; ces drapeaux ne prouvent pas que les services y sont reliés.
  alter column email_notifications set default false,
  alter column order_notifications set default false,
  alter column stock_alerts set default false,
  alter column newsletter_enabled set default false,
  alter column accept_credit_cards set default false,
  alter column accept_paypal set default false,
  alter column accept_bank_transfer set default false;

do $$
begin
  -- Le retour arrière retire uniquement la confirmation du total et conserve
  -- cette garde ; la réinstallation doit donc reconnaître le corps privé.
  if to_regprocedure('public.create_order_before_shipping_guard_20261230(text,jsonb,jsonb,text,text)') is null then
    if to_regprocedure('public.create_order(text,jsonb,jsonb,text,text)') is null then
      raise exception 'SHIPPING_GUARD_BASE_RPC_MISSING';
    end if;
    alter function public.create_order(text,jsonb,jsonb,text,text)
      rename to create_order_before_shipping_guard_20261230;
  end if;
end;
$$;
revoke all on function public.create_order_before_shipping_guard_20261230(text,jsonb,jsonb,text,text)
  from public, anon, authenticated, service_role;

create or replace function public.create_order(
  p_user_id text,
  p_items jsonb,
  p_shipping_address jsonb,
  p_coupon_code text default null,
  p_idempotency_key text default null
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  standard_cost numeric;
  free_threshold numeric;
  requested_item jsonb;
  product_row public.products%rowtype;
  selected_variation jsonb;
  raw_price numeric;
begin
  -- Conserver les erreurs et le verrou par utilisateur de la RPC précédente.
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'ORDER_ITEMS_REQUIRED';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception using errcode = '22023', message = 'ORDER_ITEMS_REQUIRED';
  end if;
  perform 1 from public.app_users where id = p_user_id and is_active = true for update;
  if not found then raise exception using errcode = '23503', message = 'ORDER_USER_NOT_FOUND'; end if;

  -- Une commande déjà enregistrée reste récupérable si les réglages sont
  -- supprimés après une réponse incertaine. Le corps précédent vérifie alors
  -- le panier, l'adresse et le coupon avant de renvoyer la même commande.
  if p_idempotency_key is not null then
    perform 1 from public.orders
      where user_id = p_user_id and idempotency_key = p_idempotency_key for share;
    if found then
      return public.create_order_before_shipping_guard_20261230(
        p_user_id, p_items, p_shipping_address, p_coupon_code, p_idempotency_key
      );
    end if;
  end if;

  -- Le verrou empêche la modification ou la suppression des réglages entre
  -- leur validation et le calcul effectué dans la même transaction.
  select standard_shipping_cost, free_shipping_threshold into standard_cost, free_threshold
    from public.store_settings where id = 'default' for share;
  if not found or standard_cost is null or free_threshold is null
     or standard_cost < 0 or free_threshold < 0
     or standard_cost::text in ('NaN', 'Infinity', '-Infinity')
     or free_threshold::text in ('NaN', 'Infinity', '-Infinity') then
    raise exception using errcode = '55000', message = 'SHIPPING_SETTINGS_UNAVAILABLE';
  end if;

  -- Les prix de variantes sont du JSON non contraint par le schéma SQL.
  -- Les verrouiller dans le même ordre que le corps transactionnel, puis
  -- refuser un prix négatif, non fini ou plus précis que le millième avant
  -- que numeric(12,3) puisse l'arrondir. Une variante NULL utilise le prix
  -- produit, conformément au calcul de la RPC existante.
  for requested_item in select value from jsonb_array_elements(p_items)
    order by value->>'product', coalesce(value->>'variationId', '') loop
    select * into product_row from public.products
      where id = requested_item->>'product' and is_demo = false for update;
    if not found then continue; end if; -- Le corps existant renvoie PRODUCT_NOT_FOUND.

    -- La conversion PostgREST fournit un identifiant synthétique aux seuls
    -- objets sans _id. Refuser les éléments malformés ou ambigus avant que la
    -- RPC historique puisse sélectionner un format différent de l'interface.
    if exists (
      select 1 from jsonb_array_elements(product_row.variations) with ordinality as entry(value, ordinality)
      where jsonb_typeof(entry.value) <> 'object'
         or (entry.value ? '_id' and jsonb_typeof(entry.value->'_id') not in ('string', 'null'))
         or (coalesce(entry.value->>'_id', '') <> '' and entry.value->>'_id' ~ '(^[[:space:]]|[[:space:]]$)')
         or (entry.value ? 'weight' and jsonb_typeof(entry.value->'weight') not in ('string', 'null'))
         or char_length(coalesce(nullif(entry.value->>'_id', ''), product_row.id || '-variation-' || entry.ordinality::text)) > 255
    ) or exists (
      select 1 from jsonb_array_elements(product_row.variations) with ordinality as entry(value, ordinality)
      group by coalesce(nullif(entry.value->>'_id', ''), product_row.id || '-variation-' || entry.ordinality::text)
      having count(*) > 1
    ) then
      raise exception using errcode = '22023', message = 'PRODUCT_VARIATION_INVALID';
    end if;
    selected_variation := null;
    if nullif(requested_item->>'variationId', '') is not null then
      select entry.value into selected_variation
        from jsonb_array_elements(product_row.variations) with ordinality as entry(value, ordinality)
       where coalesce(nullif(entry.value->>'_id', ''), product_row.id || '-variation-' || entry.ordinality::text) = requested_item->>'variationId'
       limit 1;
      if selected_variation is null then continue; end if; -- Erreur de format dans le corps existant.
      begin
        raw_price := coalesce((selected_variation->>'price')::numeric, product_row.price);
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception using errcode = '22023', message = 'PRODUCT_PRICE_UNAVAILABLE';
      end;
    else
      raw_price := product_row.price;
    end if;
    if raw_price is null or raw_price::text in ('NaN', 'Infinity', '-Infinity')
       or raw_price < 0 or raw_price > 999999999.999
       or raw_price * 1000 <> trunc(raw_price * 1000) then
      raise exception using errcode = '22023', message = 'PRODUCT_PRICE_UNAVAILABLE';
    end if;
  end loop;

  return public.create_order_before_shipping_guard_20261230(
    p_user_id, p_items, p_shipping_address, p_coupon_code, p_idempotency_key
  );
end;
$$;
revoke all on function public.create_order(text,jsonb,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.create_order(text,jsonb,jsonb,text,text) to service_role;

-- Nouvelle entrée utilisée par l'application : le prix du navigateur ne
-- détermine jamais le total, il confirme uniquement le total recalculé en base.
-- Toute différence provoque un rollback intégral (stock, coupon, panier,
-- numéro et commande). Une reprise idempotente renvoie la commande existante.
create or replace function public.create_order_with_confirmed_total(
  p_user_id text,
  p_items jsonb,
  p_shipping_address jsonb,
  p_coupon_code text default null,
  p_idempotency_key text default null,
  p_expected_total_millimes bigint default null
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  result jsonb;
begin
  result := public.create_order(p_user_id, p_items, p_shipping_address, p_coupon_code, p_idempotency_key);
  if not coalesce((result->>'was_replayed')::boolean, false) then
    if p_expected_total_millimes is null then
      raise exception using errcode = '22023', message = 'ORDER_TOTAL_CONFIRMATION_REQUIRED';
    end if;
    if p_expected_total_millimes < 0 or (result->>'total')::numeric * 1000 <> p_expected_total_millimes then
      raise exception using errcode = '22023', message = 'ORDER_TOTAL_CHANGED';
    end if;
  end if;
  return result;
end;
$$;
revoke all on function public.create_order_with_confirmed_total(text,jsonb,jsonb,text,text,bigint) from public, anon, authenticated;
grant execute on function public.create_order_with_confirmed_total(text,jsonb,jsonb,text,text,bigint) to service_role;

-- Informer PostgREST des signatures créées ou restaurées après commit.
notify pgrst, 'reload schema';
commit;
