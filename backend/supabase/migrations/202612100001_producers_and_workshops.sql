-- Producteurs, ateliers et réservations
-- ROOT history — 2026-12-10
--
-- Trois domaines :
--   1. producers / producer_products : annuaire des partenaires publiés.
--   2. workshops / workshop_bookings : ateliers datés avec réservation.
--
-- Règles de sécurité :
--   * RLS activée partout, aucune policy publique : seul le service_role
--     (API backend) accède aux tables. Le site public passe par l'API.
--   * Un producteur "draft" n'est jamais exposé par l'API publique.
--   * Les réservations ne dépassent jamais le nombre de places (trigger).
--   * Le contact d'un producteur n'est exposé que si contact_public = true.

begin;

-- ---------------------------------------------------------------------------
-- 1. Producteurs
-- ---------------------------------------------------------------------------
create table if not exists public.producers (
  id            text primary key default (gen_random_uuid())::text,
  slug          text not null unique,
  name          text not null,
  locality      text not null default '',
  specialty     text not null default '',
  history       text not null default '',
  season        text,
  photo_url     text,
  photo_alt     text,
  contact_email text,
  contact_public boolean not null default false,
  status        text not null default 'draft'
                check (status in ('draft', 'published')),
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint producers_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create index if not exists producers_status_idx on public.producers (status, display_order);
create index if not exists producers_specialty_idx on public.producers (specialty);

alter table public.producers enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Liaison produit <-> producteur
-- ---------------------------------------------------------------------------
create table if not exists public.producer_products (
  producer_id text not null references public.producers (id) on delete cascade,
  product_id  text not null references public.products (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (producer_id, product_id)
);

create index if not exists producer_products_product_idx on public.producer_products (product_id);

alter table public.producer_products enable row level security;

-- ---------------------------------------------------------------------------
-- 3. Ateliers
-- ---------------------------------------------------------------------------
create table if not exists public.workshops (
  id            text primary key default (gen_random_uuid())::text,
  slug          text not null unique,
  title         text not null,
  summary       text not null default '',
  description   text not null default '',
  photo_url     text,
  photo_alt     text,
  location      text not null default '',
  duration_minutes integer not null default 120 check (duration_minutes > 0),
  price         numeric(10, 2) not null default 0 check (price >= 0),
  starts_at     timestamptz not null,
  capacity      integer not null default 10 check (capacity > 0),
  producer_id   text references public.producers (id) on delete set null,
  status        text not null default 'draft'
                check (status in ('draft', 'published', 'cancelled')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint workshops_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create index if not exists workshops_status_start_idx on public.workshops (status, starts_at);

alter table public.workshops enable row level security;

-- ---------------------------------------------------------------------------
-- 4. Réservations
-- ---------------------------------------------------------------------------
create table if not exists public.workshop_bookings (
  id           text primary key default (gen_random_uuid())::text,
  workshop_id  text not null references public.workshops (id) on delete cascade,
  name         text not null,
  email        text not null,
  phone        text,
  seats        integer not null default 1 check (seats > 0 and seats <= 10),
  message      text,
  status       text not null default 'pending'
               check (status in ('pending', 'confirmed', 'cancelled')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists workshop_bookings_workshop_idx on public.workshop_bookings (workshop_id, status);
create index if not exists workshop_bookings_created_idx on public.workshop_bookings (created_at desc);

alter table public.workshop_bookings enable row level security;

-- ---------------------------------------------------------------------------
-- 5. Garde-fous : places disponibles et cohérence des dates
-- ---------------------------------------------------------------------------

-- Refuse une réservation qui dépasse les places restantes.
create or replace function public.workshop_guard_seats()
returns trigger
language plpgsql
as $$
declare
  workshop_capacity integer;
  workshop_status   text;
  seats_taken       integer;
begin
  select capacity, status into workshop_capacity, workshop_status
  from public.workshops
  where id = new.workshop_id;

  if workshop_capacity is null then
    raise exception 'Atelier introuvable' using errcode = '23503';
  end if;

  if workshop_status = 'cancelled' and new.status <> 'cancelled' then
    raise exception 'Cet atelier est annulé : réservation impossible'
      using errcode = '23514';
  end if;

  if new.status = 'cancelled' then
    return new;
  end if;

  select coalesce(sum(seats), 0) into seats_taken
  from public.workshop_bookings
  where workshop_id = new.workshop_id
    and status <> 'cancelled'
    and id <> coalesce(new.id, '');

  if seats_taken + new.seats > workshop_capacity then
    raise exception 'Plus assez de places disponibles (demandé %, restant %)',
      new.seats, greatest(workshop_capacity - seats_taken, 0)
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists workshop_bookings_guard_seats on public.workshop_bookings;
create trigger workshop_bookings_guard_seats
  before insert or update of seats, status, workshop_id
  on public.workshop_bookings
  for each row execute function public.workshop_guard_seats();

-- Réduire la capacité sous le nombre de places déjà réservées est refusé.
create or replace function public.workshop_guard_capacity()
returns trigger
language plpgsql
as $$
declare
  seats_taken integer;
begin
  if new.capacity >= old.capacity then
    return new;
  end if;

  select coalesce(sum(seats), 0) into seats_taken
  from public.workshop_bookings
  where workshop_id = new.id and status <> 'cancelled';

  if seats_taken > new.capacity then
    raise exception 'Capacité insuffisante : % place(s) déjà réservée(s)', seats_taken
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists workshops_guard_capacity on public.workshops;
create trigger workshops_guard_capacity
  before update of capacity
  on public.workshops
  for each row execute function public.workshop_guard_capacity();

-- updated_at automatique
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists producers_touch_updated_at on public.producers;
create trigger producers_touch_updated_at
  before update on public.producers
  for each row execute function public.touch_updated_at();

drop trigger if exists workshops_touch_updated_at on public.workshops;
create trigger workshops_touch_updated_at
  before update on public.workshops
  for each row execute function public.touch_updated_at();

drop trigger if exists workshop_bookings_touch_updated_at on public.workshop_bookings;
create trigger workshop_bookings_touch_updated_at
  before update on public.workshop_bookings
  for each row execute function public.touch_updated_at();

commit;
