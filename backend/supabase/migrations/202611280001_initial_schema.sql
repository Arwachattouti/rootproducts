-- ROOT history Supabase schema. Apply once with Supabase CLI or SQL Editor.
-- Text IDs keep API IDs compatible while foreign keys retain integrity.
create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.app_users (
  id text primary key default gen_random_uuid()::text,
  email text not null unique,
  password_hash text not null,
  first_name text not null,
  last_name text not null,
  phone text,
  role text not null default 'customer' check (role in ('customer','admin')),
  is_active boolean not null default true,
  last_login timestamptz,
  address jsonb,
  navigation_history jsonb not null default '[]'::jsonb,
  acquisition_source text not null default 'Direct',
  reset_password_token_hash text,
  reset_password_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key default gen_random_uuid()::text,
  name text not null unique,
  description text not null,
  price numeric(12,3) not null default 0 check (price >= 0),
  original_price numeric(12,3) check (original_price is null or original_price >= 0),
  variations jsonb not null default '[]'::jsonb check (jsonb_typeof(variations) = 'array'),
  seo jsonb not null default '{}'::jsonb,
  category text not null,
  images jsonb not null default '[]'::jsonb check (jsonb_typeof(images) = 'array'),
  count_in_stock integer not null default 0 check (count_in_stock >= 0),
  rating numeric(3,2) not null default 0 check (rating between 0 and 5),
  review_count integer not null default 0 check (review_count >= 0),
  weight text,
  origin text not null default 'Tunisie',
  location jsonb not null default '{}'::jsonb,
  benefits jsonb not null default '[]'::jsonb,
  ingredients jsonb not null default '[]'::jsonb,
  brand text,
  user_id text references public.app_users(id) on delete set null,
  alert_threshold integer not null default 10 check (alert_threshold >= 0),
  reviews jsonb not null default '[]'::jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.app_users(id) on delete restrict,
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  shipping_address jsonb not null,
  total numeric(12,3) not null default 0 check (total >= 0),
  status text not null default 'pending' check (status in ('pending','confirmed','shipped','delivered','cancelled')),
  payment_method text not null default 'cod' check (payment_method in ('cod','paymee')),
  payment_status text not null default 'pending' check (payment_status in ('pending','collected')),
  paymee_token text unique,
  paymee_payment_url text,
  payment_result jsonb,
  tracking_number text,
  notes text,
  is_paid boolean not null default false,
  paid_at timestamptz,
  coupon_code text,
  discount_applied numeric(12,3) not null default 0,
  idempotency_key text,
  invoice_number text,
  invoice_generated_at timestamptz,
  sms_notifications_sent jsonb not null default '{}'::jsonb,
  customer_phone text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create table if not exists public.carts (
  id text primary key default gen_random_uuid()::text,
  user_id text not null unique references public.app_users(id) on delete cascade,
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.blog_posts (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  category text not null check (category in ('Nutrition','Culture','Jardinage','Cuisine','Technique')),
  author text not null,
  published_at timestamptz not null default now(),
  read_time text not null,
  image text not null,
  excerpt text not null,
  content text,
  tags jsonb not null default '[]'::jsonb,
  is_published boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coupons (
  id text primary key default gen_random_uuid()::text,
  code text not null unique,
  discount_type text not null check (discount_type in ('percentage','fixed')),
  discount_value numeric(12,3) not null check (discount_value > 0),
  min_order_value numeric(12,3) not null default 0 check (min_order_value >= 0),
  max_uses integer check (max_uses is null or max_uses >= 0),
  used_count integer not null default 0 check (used_count >= 0),
  is_active boolean not null default true,
  expires_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketing_metrics (
  id text primary key default gen_random_uuid()::text,
  metric_date date not null unique,
  spend numeric(12,3) not null default 0,
  cpm numeric(12,3) not null default 0,
  ctr numeric(8,4) not null default 0,
  cpc numeric(12,3) not null default 0,
  conversion_rate numeric(8,4) not null default 0,
  clicks integer not null default 0,
  impressions integer not null default 0,
  orders integer not null default 0,
  revenue numeric(12,3) not null default 0,
  roas numeric(12,3) not null default 0,
  cpa numeric(12,3) not null default 0,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  status text not null default 'pending' check (status in ('pending','read','replied')),
  user_id text references public.app_users(id) on delete set null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.returns (
  id text primary key default gen_random_uuid()::text,
  order_id text not null references public.orders(id) on delete restrict,
  user_id text not null references public.app_users(id) on delete restrict,
  reason text not null check (reason in ('defective','wrong_item','not_as_described','changed_mind','other')),
  description text not null check (char_length(description) between 10 and 1000),
  photos jsonb not null default '[]'::jsonb,
  status text not null default 'requested' check (status in ('requested','approved','rejected','in_transit','received','completed')),
  refund_amount numeric(12,3) not null default 0 check (refund_amount >= 0),
  refund_status text check (refund_status is null or refund_status in ('pending','processed','failed')),
  return_shipping_label text,
  approved_by text references public.app_users(id) on delete set null,
  approved_at timestamptz,
  rejection_reason text,
  received_at timestamptz,
  completed_at timestamptz,
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_alerts (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references public.products(id) on delete cascade,
  variation_id text,
  current_stock integer not null default 0 check (current_stock >= 0),
  alert_threshold integer not null default 10 check (alert_threshold >= 0),
  alert_type text not null check (alert_type in ('low_stock','out_of_stock')),
  severity text not null default 'medium' check (severity in ('low','medium','high')),
  acknowledged boolean not null default false,
  acknowledged_by text references public.app_users(id) on delete set null,
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.visits (
  id text primary key default gen_random_uuid()::text,
  visitor_id text not null,
  user_id text references public.app_users(id) on delete set null,
  path text not null,
  visited_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id text primary key default 'default' check (id = 'default'),
  site_name text not null default 'ROOT history',
  site_description text not null default 'Produits agricoles et artisanaux tunisiens',
  contact_email text not null default '[À COMPLÉTER]',
  contact_phone text not null default '[À COMPLÉTER]',
  address text not null default '[À COMPLÉTER]',
  email_notifications boolean not null default true,
  order_notifications boolean not null default true,
  stock_alerts boolean not null default true,
  newsletter_enabled boolean not null default true,
  free_shipping_threshold numeric(12,3) not null default 25,
  standard_shipping_cost numeric(12,3) not null default 5,
  express_shipping_cost numeric(12,3) not null default 10,
  accept_credit_cards boolean not null default true,
  accept_paypal boolean not null default false,
  accept_bank_transfer boolean not null default false,
  meta_title text not null default 'ROOT history',
  meta_description text not null default '',
  meta_keywords text not null default '',
  two_factor_auth boolean not null default false,
  session_timeout integer not null default 30,
  password_policy text not null default 'medium',
  updated_at timestamptz not null default now()
);

create index if not exists products_category_idx on public.products(category);
create index if not exists products_created_at_idx on public.products(created_at desc);
create index if not exists products_search_idx on public.products using gin (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(description,'')));
create index if not exists orders_user_created_idx on public.orders(user_id, created_at desc);
create index if not exists orders_status_created_idx on public.orders(status, created_at desc);
create index if not exists returns_user_created_idx on public.returns(user_id, created_at desc);
create index if not exists returns_status_created_idx on public.returns(status, created_at desc);
create index if not exists inventory_alerts_pending_idx on public.inventory_alerts(acknowledged, created_at desc);
create index if not exists visits_time_idx on public.visits(visited_at);
create index if not exists visits_visitor_time_idx on public.visits(visitor_id, visited_at);

do $$
declare
  table_name text;
begin
  foreach table_name in array array['app_users','products','orders','carts','blog_posts','coupons','marketing_metrics','contact_messages','returns','inventory_alerts','store_settings'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', table_name);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', table_name);
  end loop;
end;
$$;

-- Server-side service-role access only; never expose the service role to Vite.
alter table public.app_users enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.carts enable row level security;
alter table public.blog_posts enable row level security;
alter table public.coupons enable row level security;
alter table public.marketing_metrics enable row level security;
alter table public.contact_messages enable row level security;
alter table public.returns enable row level security;
alter table public.inventory_alerts enable row level security;
alter table public.visits enable row level security;
alter table public.store_settings enable row level security;
