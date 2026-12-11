-- P1-22 — URL lisibles pour les articles du journal
--
-- Constat : `/blog/<uuid>` (les produits, eux, ont déjà une colonne `slug`
-- depuis `202611280002`). Aucune redirection n'existait.
--
-- Cette migration est ADDITIVE : elle ajoute une colonne, remplit les lignes
-- existantes et ajoute un index unique partiel. Aucune donnée n'est supprimée.
--
-- Retour arrière (à exécuter manuellement si nécessaire) :
--   drop index if exists public.blog_posts_slug_unique_idx;
--   alter table public.blog_posts drop column if exists slug;
--
-- Déploiement : appliquer AVANT de déployer le backend qui lit `slug`.

alter table public.blog_posts add column if not exists slug text;

-- Remplissage : titre → slug (accents retirés, tout le reste en tirets),
-- tronqué à 80 caractères. Les collisions sont résolues en ajoutant l'id court.
update public.blog_posts p
set slug = base.slug
from (
  select
    id,
    case
      when count(*) over (partition by base_slug) = 1 then base_slug
      else base_slug || '-' || left(replace(id, '-', ''), 6)
    end as slug
  from (
    select
      id,
      coalesce(
        nullif(
          left(
            trim(both '-' from regexp_replace(
              lower(translate(title,
                'àáâãäåçèéêëìíîïñòóôõöùúûüýÿÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝ',
                'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY'
              )),
              '[^a-z0-9]+', '-', 'g'
            )),
            80
          ),
          ''
        ),
        'article'
      ) as base_slug
    from public.blog_posts
  ) base
) base
where p.id = base.id
  and (p.slug is null or p.slug = '');

-- Unicité seulement quand le slug est renseigné : une ligne sans slug (import
-- en cours) ne bloque pas les autres.
create unique index if not exists blog_posts_slug_unique_idx
  on public.blog_posts (slug)
  where slug is not null;

-- Contrôle de format, aligné sur les slugs produits/producteurs.
alter table public.blog_posts
  drop constraint if exists blog_posts_slug_format;
alter table public.blog_posts
  add constraint blog_posts_slug_format
  check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
