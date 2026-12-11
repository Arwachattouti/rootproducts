-- =====================================================================
--  Avis clients vérifiés et modérés
--
--  Constat (audit du 6 décembre 2026, P0-4 / P0-5) :
--   * `products.reviews` est un jsonb que n'importe quel compte connecté
--     pouvait enrichir (`POST /api/products/:id/reviews` n'avait que
--     `protect`) : ni achat, ni commande livrée, ni modération, ni
--     anti-doublon, et `name` était stocké vide.
--   * Vérifié en base le 6/12/2026 : `products.review_count = 0` partout,
--     aucun avis n'existe encore. Il n'y a donc AUCUNE donnée à migrer et
--     aucune note inventée à reprendre.
--
--  Ce que cette migration ajoute :
--   * une table dédiée `product_reviews` (un avis = une ligne), avec
--     contrainte d'unicité (produit, client) : un avis par client et par
--     produit ;
--   * un statut de modération : `pending` → `approved` / `rejected` ;
--     seul `approved` est visible publiquement et entre dans la moyenne ;
--   * la preuve d'achat : `order_id` référence la commande livrée qui
--     autorise l'avis (contrôlée côté serveur, pas côté navigateur) ;
--   * `products.reviews` / `rating` / `review_count` restent la source
--     publique, mais sont recalculés UNIQUEMENT depuis les avis approuvés.
--
--  Additive : aucune colonne existante n'est supprimée, aucune ligne de
--  `products` n'est modifiée par la migration elle-même.
--
--  ---------------------------------------------------------------------
--  RETOUR ARRIÈRE (à exécuter en cas de problème, dans cet ordre) :
--
--    begin;
--      drop trigger if exists set_updated_at on public.product_reviews;
--      drop table if exists public.product_reviews;
--      -- les compteurs produits restent tels quels : ils ne contiennent que
--      -- des avis approuvés, donc aucune donnée inventée à effacer.
--    commit;
--
--  La table étant nouvelle, sa suppression ne perd aucun historique client.
--  ---------------------------------------------------------------------
-- =====================================================================

create table if not exists public.product_reviews (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references public.products(id) on delete cascade,
  user_id text not null references public.app_users(id) on delete cascade,
  -- Commande livrée qui justifie l'avis (preuve d'achat côté serveur).
  order_id text not null references public.orders(id) on delete restrict,
  rating integer not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 10 and 1000),
  -- Modération : rien n'est public avant approbation explicite.
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  moderated_by text references public.app_users(id) on delete set null,
  moderated_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Un seul avis par client et par produit (pas de spam de notes).
  unique (product_id, user_id)
);

create index if not exists product_reviews_product_status_idx
  on public.product_reviews(product_id, status, created_at desc);
create index if not exists product_reviews_status_created_idx
  on public.product_reviews(status, created_at desc);
create index if not exists product_reviews_user_idx
  on public.product_reviews(user_id, created_at desc);

drop trigger if exists set_updated_at on public.product_reviews;
create trigger set_updated_at before update on public.product_reviews
  for each row execute function public.set_updated_at();

-- Accès serveur uniquement (service_role) : la RLS reste activée sans policy
-- publique, comme les autres tables métier de ce schéma.
alter table public.product_reviews enable row level security;

-- ---------------------------------------------------------------------
--  Recalcul des compteurs publics d'un produit, à partir des seuls avis
--  approuvés. Appelé par le service après chaque décision de modération.
--  Un produit sans avis approuvé revient à 0 / 0 / tableau vide : aucune
--  étoile « fantôme » ne subsiste.
-- ---------------------------------------------------------------------
create or replace function public.refresh_product_review_stats(p_product_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  approved_count integer;
  approved_average numeric(3,2);
  approved_reviews jsonb;
begin
  select count(*), round(coalesce(avg(rating), 0), 2)
    into approved_count, approved_average
    from public.product_reviews
   where product_id = p_product_id and status = 'approved';

  -- `products.reviews` ne contient QUE les avis approuvés, au format attendu
  -- par le front (name, rating, comment, createdAt).
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id,
           'user', r.user_id,
           'name', trim(coalesce(u.first_name, '') || ' ' || coalesce(u.last_name, '')),
           'rating', r.rating,
           'comment', r.comment,
           'createdAt', r.created_at
         ) order by r.created_at desc), '[]'::jsonb)
    into approved_reviews
    from public.product_reviews r
    join public.app_users u on u.id = r.user_id
   where r.product_id = p_product_id and r.status = 'approved';

  update public.products
     set rating = approved_average,
         review_count = approved_count,
         reviews = approved_reviews
   where id = p_product_id;
end;
$$;

revoke all on function public.refresh_product_review_stats(text) from public, anon, authenticated;
grant execute on function public.refresh_product_review_stats(text) to service_role;
