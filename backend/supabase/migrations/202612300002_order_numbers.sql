-- Numéros lisibles pour les commandes réelles, sans modifier leurs UUID.
-- Verrouiller les écritures pendant la reprise des anciennes commandes : une
-- commande créée pendant la migration ne doit pas échapper à la numérotation.
lock table public.orders in share row exclusive mode;

alter table public.orders add column if not exists order_number integer;

-- Un compteur transactionnel évite les doublons en concurrence et ne consomme
-- pas de numéro si une création échoue ou est annulée avant le commit.
create table if not exists public.order_number_counter (
  singleton boolean primary key default true check (singleton),
  last_number integer not null default 0 check (last_number >= 0)
);
alter table public.order_number_counter enable row level security;
revoke all on table public.order_number_counter from public, anon, authenticated, service_role;
insert into public.order_number_counter (singleton, last_number)
values (true, 0) on conflict (singleton) do nothing;

-- Les démos ne prennent pas de numéro réel. Les anciennes commandes réelles
-- reçoivent un numéro stable par date, puis par UUID en cas d'égalité.
-- Préserver updated_at : seule la référence est ajoutée aux lignes existantes.
do $$
declare
  updated_at_trigger_state "char";
begin
  select tgenabled into updated_at_trigger_state
    from pg_trigger
   where tgrelid = 'public.orders'::regclass
     and tgname = 'set_updated_at' and not tgisinternal;
  if updated_at_trigger_state is not null and updated_at_trigger_state <> 'D' then
    alter table public.orders disable trigger set_updated_at;
  end if;

  with missing as (
    select id,
           row_number() over (order by created_at, id)
             + greatest(
                 (select last_number from public.order_number_counter where singleton),
                 coalesce((select max(order_number) from public.orders), 0)
               ) as assigned_number
      from public.orders
     where is_demo = false and order_number is null
  )
  update public.orders as orders
     set order_number = missing.assigned_number
    from missing where orders.id = missing.id;

  update public.order_number_counter
     set last_number = greatest(last_number, coalesce((select max(order_number) from public.orders), 0))
   where singleton;

  if updated_at_trigger_state = 'O' then
    alter table public.orders enable trigger set_updated_at;
  elsif updated_at_trigger_state = 'R' then
    alter table public.orders enable replica trigger set_updated_at;
  elsif updated_at_trigger_state = 'A' then
    alter table public.orders enable always trigger set_updated_at;
  end if;
end;
$$;

create unique index if not exists orders_order_number_unique_idx
  on public.orders (order_number) where order_number is not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.orders'::regclass and conname = 'orders_order_number_kind_check'
  ) then
    alter table public.orders add constraint orders_order_number_kind_check
      check ((is_demo and order_number is null)
          or (not is_demo and order_number is not null and order_number > 0));
  end if;
end;
$$;

-- L'insertion et l'incrément du compteur partagent la transaction de commande.
-- Le numéro et le caractère démo sont immuables après création.
create or replace function public.assign_order_number()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if tg_op = 'INSERT' then
    if new.order_number is not null then
      raise exception using errcode = '22023', message = 'ORDER_NUMBER_AUTOMATIC';
    end if;
    if not new.is_demo then
      update public.order_number_counter
         set last_number = last_number + 1
       where singleton
       returning last_number into new.order_number;
      if not found then
        raise exception using errcode = '55000', message = 'ORDER_NUMBER_COUNTER_MISSING';
      end if;
    end if;
  elsif new.order_number is distinct from old.order_number
     or new.is_demo is distinct from old.is_demo then
    raise exception using errcode = '22023', message = 'ORDER_NUMBER_IMMUTABLE';
  end if;
  return new;
end;
$$;

revoke all on function public.assign_order_number() from public, anon, authenticated, service_role;
drop trigger if exists assign_order_number on public.orders;
create trigger assign_order_number before insert or update on public.orders
  for each row execute function public.assign_order_number();

-- PostgREST doit exposer la nouvelle colonne sans attendre son prochain cycle.
notify pgrst, 'reload schema';
