-- =====================================================================
--  Newsletter : table dédiée et désinscription réelle
--
--  Constat (audit du 6 décembre 2026, P1-12) :
--   * le formulaire annonçait « Désinscription possible à tout moment » ;
--   * aucune route, aucun lien, aucune colonne ne le permettait : les
--     inscriptions étaient jetées dans `contact_messages` sous un sujet
--     « Newsletter », sans état de désinscription ;
--   * une promesse non tenue est aussi une obligation légale non remplie
--     (droit d'opposition, RGPD art. 21 / loi tunisienne 2004-63).
--
--  Ce que cette migration ajoute :
--   * une table `newsletter_subscribers` (une ligne par adresse) ;
--   * `unsubscribed_at` : la date de désinscription, jamais effacée ;
--   * `unsubscribe_token` : jeton aléatoire, pour qu'un lien de désinscription
--     ne contienne JAMAIS l'adresse e-mail en clair ;
--   * reprise des inscriptions existantes (celles de `contact_messages`),
--     marquées comme non confirmées.
--
--  Additive : aucune ligne de `contact_messages` n'est supprimée ni modifiée.
--
--  ---------------------------------------------------------------------
--  RETOUR ARRIÈRE :
--
--    begin;
--      drop table if exists public.newsletter_subscribers;
--    commit;
--
--  Les inscriptions d'origine restent intactes dans `contact_messages` :
--  rien n'est perdu, la table n'était qu'un index de service.
--  ---------------------------------------------------------------------
-- =====================================================================

create table if not exists public.newsletter_subscribers (
  id text primary key default gen_random_uuid()::text,
  email text not null unique,
  -- Jeton opaque utilisé dans les liens de désinscription (jamais l'e-mail).
  unsubscribe_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  -- Traçabilité : d'où vient l'inscription, et quand elle a été défaite.
  source text not null default 'site',
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists newsletter_subscribers_active_idx
  on public.newsletter_subscribers(subscribed_at desc)
  where unsubscribed_at is null;

create index if not exists newsletter_subscribers_token_idx
  on public.newsletter_subscribers(unsubscribe_token);

drop trigger if exists set_updated_at on public.newsletter_subscribers;
create trigger set_updated_at before update on public.newsletter_subscribers
  for each row execute function public.set_updated_at();

alter table public.newsletter_subscribers enable row level security;

-- Reprise : les adresses déjà inscrites via le formulaire (sujet dédié).
-- Elles sont conservées telles quelles ; aucune adresse n'est inventée.
insert into public.newsletter_subscribers (email, source, subscribed_at)
select distinct lower(cm.email), 'contact_messages', coalesce(cm.created_at, now())
  from public.contact_messages cm
 where lower(cm.subject) = 'newsletter'
   and cm.email is not null
   and char_length(cm.email) <= 254
on conflict (email) do nothing;

comment on column public.newsletter_subscribers.unsubscribe_token is
  'Jeton de désinscription : le lien ne doit jamais contenir l''adresse e-mail en clair.';
